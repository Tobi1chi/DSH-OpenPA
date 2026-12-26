import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { compactEntrypoint, labelSpeaker } from "../src/presentation.ts";
import { discussionCommand } from "../src/topic.ts";

test("speaker label stays out of source evidence and external context", () => {
  const text = "回忆里写的是你，刚才回来的是我。";
  const original = createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });
  assert.deepEqual(labelSpeaker(original).content, [{ type: "text", text: "【用户】\n" }, { type:"text",text }]);
  assert.deepEqual(original.content, [{ type: "text", text }]);
  const material = createUserMessage({ source: {kind:"pa-fork-result",role:"heartbeat",runId:"1"}, content: original.content });
  assert.equal(labelSpeaker(material), material);
});

test("the CLI keeps one stable text entry while full options remain available on the original tool", () => {
  const send = { name:"im_send", description:"送达", parameters: { properties: { text:{type:"string"}, files:{type:"array"} } } };
  const direct = compactEntrypoint(send);
  assert.deepEqual(Object.keys(direct.parameters.properties as object), ["text"]);
  assert.equal(direct.parameters.additionalProperties, false);
  assert.match(direct.description, /pa im send --help/);
  const progress = { type:"boolean", description:"进度" };
  const noted = compactEntrypoint({ ...send, parameters: { properties: { ...send.parameters.properties, progress } } });
  assert.deepEqual(noted.parameters.properties, { text:{type:"string"}, progress });
  assert.deepEqual(noted.parameters.required, ["text"]);
  assert.ok(send.parameters.properties.files);
  const coding = { name:"coding", description:"a long guide", parameters: { required:["description","prompt"], properties: {
    prompt:{type:"string"}, description:{type:"string"}, custom:{type:"string",enum:["foo","bar"]} } } };
  const compact = compactEntrypoint(coding);
  assert.deepEqual(compact.parameters.required, coding.parameters.required);
  assert.deepEqual((compact.parameters.properties as typeof coding.parameters.properties).custom, coding.parameters.properties.custom);
});

test("topic create and post accept a single JSON source, including piped input", () => {
  const create = '{"title":"灵感","body":"动机"}';
  assert.deepEqual(discussionCommand(["topic","create"], create), discussionCommand(["topic","create",create]));
  assert.deepEqual(discussionCommand(["topic","list"]), ["topic",'{"op":"ls"}']);
  assert.deepEqual(discussionCommand(["msg","post","T-2"], '{"body":"下一步"}'), ["topic",'{"body":"下一步","op":"post","topic":"T-2"}']);
  assert.deepEqual(discussionCommand(["msg","reply","m-3"], '{"body":"已核对"}'), ["topic",'{"body":"已核对","op":"reply","replyTo":"m-3"}']);
  assert.equal(discussionCommand(["topic",'{"op":"ls"}']), undefined);
  assert.equal(discussionCommand(["msg","read","{}"]), undefined);
  assert.equal(discussionCommand(["topic","create","--help"]), undefined);
  assert.throws(()=>discussionCommand(["topic","create",create],create),SyntaxError);
  assert.throws(()=>discussionCommand(["topic","read","T-1"],'{"topic":"T-2"}'),SyntaxError);
  assert.throws(()=>discussionCommand(["msg","post","T-1"],'{"op":"close"}'),SyntaxError);
  assert.throws(()=>discussionCommand(["topic","create","[]"]),SyntaxError);
});
