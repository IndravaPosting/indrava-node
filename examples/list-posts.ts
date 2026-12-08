import { createClient } from "@indrava/sdk";

const indrava = createClient();

// pages() follows the cursor for you
for await (const post of indrava.pages("posts.list", { status: ["scheduled"], limit: 50 }))
  console.log(post.id, post.status, post.scheduledAt);
