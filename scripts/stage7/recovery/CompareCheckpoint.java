import com.google.apphosting.datastore.shared.Config.DatastoreConfig;
import com.google.cloud.datastore.core.rep.ReadResult;
import com.google.cloud.datastore.emulator.impl.util.FirestoreEmulatorConverters;
import com.google.cloud.datastore.util.leveldb.ExportImportUtil;
import com.google.cloud.datastore.util.leveldb.LevelDBLogReaderChannel;
import com.google.firestore.v1.BatchGetDocumentsRequest;
import com.google.firestore.v1.Document;
import com.google.firestore.v1.CommitRequest;
import com.google.firestore.v1.ListCollectionIdsRequest;
import com.google.firestore.v1.Precondition;
import com.google.firestore.v1.Write;
import com.google.firestore.v1.FirestoreGrpc;
import com.google.protobuf.CodedOutputStream;
import com.google.storage.onestore.v3.proto2api.OnestoreEntity.EntityProto;
import io.grpc.ManagedChannelBuilder;
import io.grpc.Metadata;
import io.grpc.stub.MetadataUtils;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.Set;
import java.util.concurrent.TimeUnit;

class CompareCheckpoint {
    private static final String PROJECT = "demo-isr-sandbox";
    private static final String DATABASE = "projects/" + PROJECT + "/databases/(default)";
    private static final String DOCUMENTS = DATABASE + "/documents/";
    private static final Set<String> PARTITIONS = Set.of(PROJECT, "dev~" + PROJECT, "s~" + PROJECT);
    private static final int EXPECTED = 25033;
    private static final int PAGE_SIZE = 48;
    private static final int PAGE_BYTES = 4 * 1024 * 1024;

    private static Path shardDirectory(Path root) throws Exception {
        Path overall = root.resolve("firestore/firestore.overall_export_metadata");
        var metadata = ExportImportUtil.parseOverallMetadataFile(overall.toFile());
        if (metadata.getExportPointersCount() != 1) {
            throw new IllegalStateException("Expected one sandbox namespace export");
        }
        Path index = overall.getParent().resolve(metadata.getExportPointers(0).getExportMetadataFile()).normalize();
        if (!index.startsWith(root) || !Files.isRegularFile(index)) {
            throw new IllegalStateException("Unexpected checkpoint metadata reference");
        }
        return index.getParent();
    }

    private static void createBatch(FirestoreGrpc.FirestoreBlockingStub firestore,
                                    HashMap<String, Document> batch) {
        var request = CommitRequest.newBuilder().setDatabase(DATABASE);
        var absent = Precondition.newBuilder().setExists(false);
        for (var doc : batch.values()) {
            request.addWrites(Write.newBuilder()
                    .setUpdate(doc.toBuilder().clearCreateTime().clearUpdateTime())
                    .setCurrentDocument(absent));
        }
        var response = firestore.withDeadlineAfter(90, TimeUnit.SECONDS).commit(request.build());
        if (response.getWriteResultsCount() != batch.size()) {
            throw new IllegalStateException("Incomplete create-only commit");
        }
    }

    private static void compareBatch(FirestoreGrpc.FirestoreBlockingStub firestore,
                                     HashMap<String, Document> expected, MessageDigest digest) throws Exception {
        var names = expected.keySet().stream().sorted().toList();
        var call = firestore.withDeadlineAfter(60, TimeUnit.SECONDS).batchGetDocuments(
                BatchGetDocumentsRequest.newBuilder().setDatabase(DATABASE).addAllDocuments(names).build()
        );
        var verified = new HashMap<String, byte[]>();
        while (call.hasNext()) {
            var result = call.next();
            if (!result.hasFound()) {
                throw new IllegalStateException("A checkpoint record is missing from the restored copy");
            }
            var found = result.getFound();
            var wanted = expected.remove(found.getName());
            if (wanted == null) throw new IllegalStateException("Unexpected or duplicate restored record");
            if (!wanted.getFieldsMap().equals(found.getFieldsMap())) {
                throw new IllegalStateException("Typed field mismatch in collection " +
                        found.getName().substring(DOCUMENTS.length()).split("/")[0]);
            }
            var canonical = found.toBuilder().clearCreateTime().clearUpdateTime().build();
            byte[] bytes = new byte[canonical.getSerializedSize()];
            var writer = CodedOutputStream.newInstance(bytes);
            writer.useDeterministicSerialization();
            canonical.writeTo(writer);
            writer.checkNoSpaceLeft();
            verified.put(found.getName(), MessageDigest.getInstance("SHA-256").digest(bytes));
        }
        if (!expected.isEmpty()) throw new IllegalStateException("Incomplete restored batch");
        for (var name : names) digest.update(verified.get(name));
    }

    public static void main(String[] args) throws Exception {
        if (args.length < 1 || args.length > 2 || args.length == 2 && !args[1].equals("--create-only")) {
            throw new IllegalArgumentException("Expected a checkpoint path and optional --create-only");
        }
        boolean restore = args.length == 2;
        var root = Path.of(args[0]).toAbsolutePath().normalize();
        var directory = shardDirectory(root);
        var converter = new FirestoreEmulatorConverters(PROJECT, DatastoreConfig.getDefaultInstance());
        var channel = ManagedChannelBuilder.forAddress("127.0.0.1", 18124).usePlaintext().build();
        var headers = new Metadata();
        headers.put(Metadata.Key.of("authorization", Metadata.ASCII_STRING_MARSHALLER), "Bearer owner");
        var firestore = FirestoreGrpc.newBlockingStub(channel)
                .withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers));
        var matched = new HashSet<String>();
        var batch = new HashMap<String, Document>();
        var digest = MessageDigest.getInstance("SHA-256");

        int bytes = 0;
        int nextProgress = 4096;
        try (var files = Files.list(directory)) {
            if (restore) {
                var collectionIds = firestore.withDeadlineAfter(20, TimeUnit.SECONDS).listCollectionIds(
                        ListCollectionIdsRequest.newBuilder().setParent(DATABASE + "/documents")
                                .setPageSize(1).build()
                );
                if (collectionIds.getCollectionIdsCount() != 0 || !collectionIds.getNextPageToken().isEmpty()) {
                    throw new IllegalStateException("Create-only restore requires an empty disposable database");
                }
            }
            for (var file : files.filter(p -> p.getFileName().toString().matches("output-[0-9]+")).sorted().toList()) {
                try (var reader = new LevelDBLogReaderChannel(Files.newByteChannel(file))) {
                    EntityProto row;
                    while ((row = reader.readProtoMessage(EntityProto.parser())) != null) {
                        var key = row.getKey();
                        if (!PARTITIONS.contains(key.getApp()) || !key.getNameSpace().isEmpty()
                                || !Set.of("", "(default)").contains(key.getDatabaseId())) {
                            throw new IllegalStateException("Unexpected checkpoint project, namespace or database");
                        }
                        var expected = converter.toDocument(ReadResult.createNoVersion(converter.proto2ToEntity(row)));
                        var name = expected.getName();
                        if (!name.startsWith(DOCUMENTS) || !matched.add(name)) {
                            throw new IllegalStateException("Checkpoint record is duplicated or outside the sandbox database");
                        }
                        int size = expected.getSerializedSize();
                        if (size > PAGE_BYTES) throw new IllegalStateException("A checkpoint record exceeds the batch limit");
                        if (!batch.isEmpty() && (batch.size() == PAGE_SIZE || bytes + size > PAGE_BYTES)) {
                            if (restore) createBatch(firestore, batch);
                            compareBatch(firestore, batch, digest);
                            bytes = 0;
                            if (matched.size() - 1 >= nextProgress) {
                                System.out.printf("Matched %d checkpoint records so far.%n", matched.size() - 1);
                                nextProgress += 4096;
                            }
                        }
                        batch.put(name, expected);
                        bytes += size;
                    }
                }
            }
            if (!batch.isEmpty()) {
                if (restore) createBatch(firestore, batch);
                compareBatch(firestore, batch, digest);
            }
        } finally {
            channel.shutdownNow().awaitTermination(5, TimeUnit.SECONDS);
        }
        if (matched.size() != EXPECTED) throw new IllegalStateException("Unexpected checkpoint record count");
        System.out.printf("{\"expected\":%d,\"matched\":%d,\"recordSha256\":\"%s\"}%n",
                EXPECTED, matched.size(), HexFormat.of().formatHex(digest.digest()));
    }
}