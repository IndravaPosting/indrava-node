import { createClient } from "@indrava/sdk";

const indrava = createClient(); // reads INDRAVA_API_KEY

for (const channel of await indrava.channels.list()) console.log(channel.id, channel.name);
