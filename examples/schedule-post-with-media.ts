import { openAsBlob } from "node:fs";
import { createClient } from "@indrava/sdk";

const indrava = createClient();
const [channel] = await indrava.channels.list();
if (!channel) throw new Error("Connect a channel in the app first");

const file = await indrava.upload(await openAsBlob("photo.jpg"), { name: "photo.jpg" });
const post = await indrava.posts.save(
  {
    parts: [{ text: "Hello from the Indrava SDK", mediaIds: [file.id] }],
    targets: [{ channelId: channel.id }],
    action: "schedule", // needs the posts:publish scope; "draft" does not
    scheduledAt: "2027-01-31T09:00:00Z",
  },
  { headers: { "idempotency-key": crypto.randomUUID() } }, // a retry returns the same post
);
console.log(post.id);
