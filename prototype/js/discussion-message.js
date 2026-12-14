(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ISRDiscussionMessage = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function messageData(uid, text, timestamp, parentID) {
    const message = {uid, text, timestamp, marks: []};
    if (parentID !== null) message.parentID = parentID;
    return message;
  }
  function messagePreview(message, name) {
    return {
      last_message_sender_name: name,
      last_message_sender_uid: message.uid,
      last_message_text: message.text,
      last_message_timestamp: message.timestamp
    };
  }
  return {messageData, messagePreview};
}));
