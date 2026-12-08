// Generated from openapi.json by scripts/regenerate.ts (npm run generate). Do not edit by hand.

/** Where each operation lives, and which of its input fields travel in the query string. */
export const OPERATIONS = {
  "advocacy.leaderboard": { method: "GET", path: "/advocacy/leaderboard", query: ["programId","from","to"], summary: "Advocacy leaderboard: points, shares and clicks per advocate" },
  "advocacy.stories": { method: "GET", path: "/advocacy/stories", query: ["programId","status"], summary: "List advocacy stories" },
  "advocacy.storySave": { method: "POST", path: "/advocacy/stories", query: [], summary: "Create or update an advocacy story (a draft until published)" },
  "agent.ask": { method: "POST", path: "/posts/assistant", query: [], summary: "Ask Indrava's assistant to draft or plan posts" },
  "ai.generation": { method: "GET", path: "/media/generate/options", query: [], summary: "List the image and video generators and the credits left" },
  "ai.image": { method: "POST", path: "/media/generate/image", query: [], summary: "Generate an image into the media library" },
  "ai.videoStart": { method: "POST", path: "/media/generate/video", query: [], summary: "Start generating a video into the media library" },
  "ai.videoStatus": { method: "GET", path: "/media/generate/video/{id}", query: [], summary: "Get the state of a video generation" },
  "aiTools.altText": { method: "POST", path: "/ai/alt-text", query: [], summary: "Write alt text for pictures in the media library" },
  "aiTools.check": { method: "POST", path: "/ai/check", query: [], summary: "Check a text for harmful content" },
  "aiTools.draft": { method: "POST", path: "/ai/draft", query: [], summary: "Write a post from a brief, a text or a web page" },
  "aiTools.hashtags": { method: "POST", path: "/ai/hashtags", query: [], summary: "Suggest hashtags for a post" },
  "aiTools.rewrite": { method: "POST", path: "/ai/rewrite", query: [], summary: "Change a post, or a passage of it, by any instruction" },
  "aiTools.score": { method: "POST", path: "/ai/score", query: [], summary: "Predict how a draft will engage on a channel" },
  "aiTools.transcribe": { method: "POST", path: "/ai/transcribe", query: [], summary: "Transcribe an audio or video file" },
  "aiTools.translate": { method: "POST", path: "/ai/translate", query: [], summary: "Translate a post into one or more languages" },
  "analytics.audience": { method: "GET", path: "/analytics/channels/{id}/audience", query: [], summary: "A channel's audience by age, gender, country, city and language" },
  "analytics.bestTime": { method: "GET", path: "/analytics/best-time", query: ["from","to","timezone","channelIds","source"], summary: "The weekdays and hours whose posts did best in a period" },
  "analytics.breakdowns": { method: "GET", path: "/analytics/breakdowns", query: ["from","to","timezone","channelIds","source"], summary: "Hashtags, post types, lengths, hooks, authors, frequency and rates of a period" },
  "analytics.channel": { method: "GET", path: "/analytics/channels/{id}", query: ["days"], summary: "One channel's own platform numbers for its last 7, 30 or 90 days" },
  "analytics.channels": { method: "GET", path: "/analytics/channels", query: ["from","to","timezone","channelIds","source"], summary: "Daily numbers per channel for a period" },
  "analytics.export": { method: "GET", path: "/analytics/export", query: ["from","to","timezone","channelIds","source","table","format","channelId","days"], summary: "Export one analytics table as CSV, Markdown or an Excel workbook" },
  "analytics.lookup": { method: "GET", path: "/analytics/posts/lookup", query: ["url"], summary: "The numbers of one post, found by its link" },
  "analytics.overview": { method: "GET", path: "/analytics/overview", query: ["from","to","timezone","channelIds","source"], summary: "Totals for a period, with change against the period before" },
  "analytics.syncExternal": { method: "POST", path: "/analytics/sync-external", query: [], summary: "Read posts made outside Indrava and the audience split now" },
  "analytics.tags": { method: "GET", path: "/analytics/tags", query: ["from","to","timezone","channelIds","source"], summary: "Performance per tag in a period" },
  "analytics.topPosts": { method: "GET", path: "/analytics/posts", query: ["from","to","timezone","channelIds","source","limit"], summary: "The best-performing posts of a period" },
  "analyticsPrefs.takeaways": { method: "GET", path: "/analytics/takeaways", query: [], summary: "The weekly score and suggestions of each channel" },
  "approvals.decide": { method: "POST", path: "/approvals/{postId}/decision", query: [], summary: "Approve or reject a post that is awaiting approval" },
  "approvals.decideMany": { method: "POST", path: "/approvals/decisions", query: [], summary: "Approve or reject up to 100 posts at once" },
  "approvals.list": { method: "GET", path: "/approvals", query: ["status","postId","approverId","clientId","step"], summary: "List approval requests (pending ones unless `status` says otherwise)" },
  "approvals.requestMany": { method: "POST", path: "/posts/submissions", query: [], summary: "Submit up to 100 drafts for approval in one call" },
  "approvals.submit": { method: "POST", path: "/posts/{postId}/submit", query: [], summary: "Submit a draft: for approval, or straight to the calendar when none is needed" },
  "approvals.withdraw": { method: "POST", path: "/posts/{postId}/withdraw", query: [], summary: "Take a post back from approval: it becomes a draft again" },
  "automations.contacts": { method: "GET", path: "/automations/contacts", query: ["q","ruleId","limit"], summary: "People who gave an address in an automation flow" },
  "automations.deletePublished": { method: "DELETE", path: "/posts/{id}/published", query: [], summary: "Delete a published post at the platform (the post stays in Indrava)" },
  "automations.editPublished": { method: "PATCH", path: "/posts/{id}/published", query: [], summary: "Edit the text of a published post at the platform" },
  "automations.followUps": { method: "GET", path: "/automations/follow-ups", query: ["from","to"], summary: "Quotes, reposts and plugs still to go out in a time range" },
  "automations.history": { method: "GET", path: "/automations/history", query: ["ruleId","status","from","to","limit","before"], summary: "Automation run history across rules, filtered by rule, status and dates" },
  "automations.list": { method: "GET", path: "/automations", query: [], summary: "List automation rules" },
  "automations.numbers": { method: "GET", path: "/automations/numbers", query: [], summary: "Per rule: triggered, sent, answered, failed, link clicks and each flow step" },
  "automations.postRanking": { method: "GET", path: "/automations/posts", query: ["ruleId","limit"], summary: "Posts ranked by how many automation runs they brought" },
  "automations.remove": { method: "DELETE", path: "/automations/{id}", query: [], summary: "Delete an automation rule and its run history" },
  "automations.runs": { method: "GET", path: "/automations/{ruleId}/runs", query: [], summary: "A rule's 50 newest runs: what it did, or why it could not" },
  "automations.save": { method: "POST", path: "/automations", query: [], summary: "Create an automation rule, or with `id` change one" },
  "bio.list": { method: "GET", path: "/links/bio", query: [], summary: "List link-in-bio pages with their public addresses" },
  "bio.stats": { method: "GET", path: "/links/bio/{id}/stats", query: ["from","to"], summary: "Views, clicks and click-through of a bio page" },
  "broadcasts.export": { method: "GET", path: "/broadcasts/export", query: [], summary: "Export broadcast groups and saved messages" },
  "broadcasts.groups.change": { method: "POST", path: "/broadcasts/groups/{id}/members/change", query: [], summary: "Add partners to a group or remove some" },
  "broadcasts.groups.list": { method: "GET", path: "/broadcasts/groups", query: [], summary: "List broadcast groups" },
  "broadcasts.groups.members": { method: "PUT", path: "/broadcasts/groups/{id}/members", query: [], summary: "Set a group's partners" },
  "broadcasts.groups.remove": { method: "DELETE", path: "/broadcasts/groups/{id}", query: [], summary: "Delete a broadcast group" },
  "broadcasts.groups.save": { method: "POST", path: "/broadcasts/groups", query: [], summary: "Create or update a broadcast group" },
  "broadcasts.import": { method: "POST", path: "/broadcasts/import", query: [], summary: "Import broadcast groups and saved messages from JSON" },
  "broadcasts.messages.get": { method: "GET", path: "/broadcasts/messages/{id}", query: [], summary: "Get a saved broadcast message" },
  "broadcasts.messages.list": { method: "GET", path: "/broadcasts/messages", query: [], summary: "List saved broadcast messages" },
  "broadcasts.messages.remove": { method: "DELETE", path: "/broadcasts/messages/{id}", query: [], summary: "Delete a saved broadcast message" },
  "broadcasts.messages.restore": { method: "POST", path: "/broadcasts/messages/{id}/restore", query: [], summary: "Restore an earlier version of a saved message" },
  "broadcasts.messages.save": { method: "POST", path: "/broadcasts/messages", query: [], summary: "Create or update a saved broadcast message" },
  "broadcasts.messages.versions": { method: "GET", path: "/broadcasts/messages/{id}/versions", query: [], summary: "List a saved message's versions" },
  "broadcasts.partners.export": { method: "GET", path: "/broadcasts/partners/export", query: ["format","groupId"], summary: "Export broadcast partners" },
  "broadcasts.partners.import": { method: "POST", path: "/broadcasts/partners/import", query: [], summary: "Import broadcast partners from CSV or JSON" },
  "broadcasts.partners.list": { method: "GET", path: "/broadcasts/partners", query: [], summary: "List broadcast partners" },
  "broadcasts.partners.remove": { method: "DELETE", path: "/broadcasts/partners/{id}", query: [], summary: "Delete a broadcast partner" },
  "broadcasts.partners.save": { method: "POST", path: "/broadcasts/partners", query: [], summary: "Create or update a broadcast partner" },
  "broadcasts.partners.test": { method: "POST", path: "/broadcasts/partners/{id}/test", query: [], summary: "Send a test message to one partner" },
  "broadcasts.posts.deleteAll": { method: "DELETE", path: "/broadcasts/posts/{postId}", query: [], summary: "Delete the message from every partner's server" },
  "broadcasts.posts.editAll": { method: "POST", path: "/broadcasts/posts/{postId}/edit-all", query: [], summary: "Edit the message in every partner's server" },
  "broadcasts.posts.retryFailed": { method: "POST", path: "/broadcasts/posts/{postId}/retry-failed", query: [], summary: "Resend to the partners that failed" },
  "broadcasts.preview": { method: "POST", path: "/broadcasts/preview", query: [], summary: "Preview a broadcast for one partner" },
  "broadcasts.sends.list": { method: "GET", path: "/broadcasts/sends", query: ["postId","partnerId","status","limit"], summary: "List what each partner received" },
  "broadcasts.settings.get": { method: "GET", path: "/broadcasts/settings", query: [], summary: "Broadcast settings" },
  "broadcasts.settings.save": { method: "PUT", path: "/broadcasts/settings", query: [], summary: "Change broadcast settings" },
  "broadcasts.webhooks.add": { method: "POST", path: "/broadcasts/webhooks", query: [], summary: "Add webhooks to a partner or a group" },
  "broadcasts.webhooks.list": { method: "GET", path: "/broadcasts/webhooks", query: [], summary: "List extra broadcast webhooks" },
  "broadcasts.webhooks.remove": { method: "DELETE", path: "/broadcasts/webhooks/{id}", query: [], summary: "Delete an extra broadcast webhook" },
  "broadcasts.webhooks.test": { method: "POST", path: "/broadcasts/webhooks/{id}/test", query: [], summary: "Send a test message to one extra webhook" },
  "broadcasts.webhooks.update": { method: "PATCH", path: "/broadcasts/webhooks/{id}", query: [], summary: "Change an extra broadcast webhook" },
  "bulk.export": { method: "GET", path: "/posts/export/plan", query: ["format","timezone","status","from","to","channelIds","clientId","tagId"], summary: "Export the plan as a CSV" },
  "bulk.import": { method: "POST", path: "/posts/import", query: [], summary: "Import many posts from a CSV or a list of rows" },
  "bulk.template": { method: "GET", path: "/posts/import/template", query: ["format"], summary: "Download the CSV template for bulk import" },
  "channels.connect": { method: "POST", path: "/channels/connect", query: [], summary: "Connect a channel with credential fields" },
  "channels.disable": { method: "POST", path: "/channels/{id}/disable", query: [], summary: "Pause a channel" },
  "channels.enable": { method: "POST", path: "/channels/{id}/enable", query: [], summary: "Resume a paused channel" },
  "channels.fieldOptions": { method: "GET", path: "/channels/{channelId}/options", query: ["field","query","settings"], summary: "List the choices of a live settings field" },
  "channels.get": { method: "GET", path: "/channels/{id}", query: [], summary: "Get one channel with its platform's rules" },
  "channels.impact": { method: "GET", path: "/channels/{id}/impact", query: [], summary: "What removing or pausing a channel touches" },
  "channels.list": { method: "GET", path: "/channels", query: ["clientId"], summary: "List connected channels" },
  "channels.providers": { method: "GET", path: "/channels/providers", query: [], summary: "List the platforms Indrava can post to" },
  "channels.remove": { method: "DELETE", path: "/channels/{id}", query: [], summary: "Remove a channel" },
  "channels.rename": { method: "PATCH", path: "/channels/{id}", query: [], summary: "Give a channel a display name of your own" },
  "channels.setPreferences": { method: "PUT", path: "/channels/{id}/preferences", query: [], summary: "Save a channel's own preferences" },
  "channels.updateCredentials": { method: "PUT", path: "/channels/{id}/credentials", query: [], summary: "Replace the credentials of a channel that connects with fields" },
  "channelSets.list": { method: "GET", path: "/sets", query: [], summary: "List channel sets" },
  "channelSets.remove": { method: "DELETE", path: "/sets/{id}", query: [], summary: "Delete a channel set" },
  "channelSets.save": { method: "POST", path: "/sets", query: [], summary: "Create or update a channel set" },
  "clients.list": { method: "GET", path: "/clients", query: [], summary: "List clients" },
  "comments.add": { method: "POST", path: "/posts/{postId}/comments", query: [], summary: "Comment on a post, or on a passage of it, or suggest an edit" },
  "comments.edit": { method: "PATCH", path: "/posts/comments/{id}", query: [], summary: "Edit your own comment" },
  "comments.list": { method: "GET", path: "/posts/{postId}/comments", query: [], summary: "List a post's comments" },
  "comments.remove": { method: "DELETE", path: "/posts/comments/{id}", query: [], summary: "Delete your own comment (or any, for those who manage the workspace)" },
  "comments.reply": { method: "POST", path: "/posts/comments/{id}/replies", query: [], summary: "Reply to a comment" },
  "comments.resolve": { method: "POST", path: "/posts/comments/{id}/resolve", query: [], summary: "Settle or reopen a comment thread" },
  "comments.suggestion": { method: "POST", path: "/posts/comments/{id}/suggestion", query: [], summary: "Accept or reject a suggested edit" },
  "competitors.add": { method: "POST", path: "/competitors", query: [], summary: "Follow a public account as a competitor" },
  "competitors.list": { method: "GET", path: "/competitors", query: [], summary: "List the followed competitors with their numbers" },
  "connections.complete": { method: "POST", path: "/channels/oauth/complete", query: [], summary: "Finish an OAuth connection after the sign-in" },
  "connections.inviteLink.create": { method: "POST", path: "/channels/invites", query: [], summary: "Create a one-hour link that lets someone without an account connect a channel" },
  "connections.inviteLink.list": { method: "GET", path: "/channels/invites", query: [], summary: "List the connect links that still work" },
  "connections.inviteLink.revoke": { method: "DELETE", path: "/channels/invites/{id}", query: [], summary: "Stop a connect link from working" },
  "connections.reconnect": { method: "POST", path: "/channels/{channelId}/reconnect", query: [], summary: "Get a hosted link that signs a channel in again" },
  "connections.start": { method: "POST", path: "/channels/oauth/start", query: [], summary: "Get the sign-in URL that connects a channel on an OAuth platform" },
  "connections.status": { method: "GET", path: "/channels/{channelId}/status", query: [], summary: "Live state of a channel's connection" },
  "designs.render": { method: "POST", path: "/designs/render", query: [], summary: "Render a template into library images" },
  "designs.renderStatus": { method: "GET", path: "/designs/render/{id}", query: [], summary: "Get the state of a render" },
  "designs.templates.list": { method: "GET", path: "/designs/templates", query: [], summary: "List design templates" },
  "embed.tenants.addMember": { method: "POST", path: "/embed/tenants/{externalId}/members", query: [], summary: "Add a member to a tenant workspace" },
  "embed.tenants.branding": { method: "GET", path: "/embed/tenants/{externalId}/branding", query: [], summary: "Get a tenant workspace's branding and connect-page options" },
  "embed.tenants.channels": { method: "GET", path: "/embed/tenants/{externalId}/channels", query: [], summary: "List a tenant workspace's channels" },
  "embed.tenants.connectUrl": { method: "POST", path: "/embed/tenants/{externalId}/connect", query: [], summary: "Get a one-hour link where your customer connects a channel" },
  "embed.tenants.create": { method: "POST", path: "/embed/tenants", query: [], summary: "Create (or update) a workspace for one of your customers" },
  "embed.tenants.credits": { method: "GET", path: "/embed/tenants/{externalId}/credits", query: [], summary: "Read a tenant workspace's AI credit balance" },
  "embed.tenants.list": { method: "GET", path: "/embed/tenants", query: [], summary: "List the workspaces you created for your customers" },
  "embed.tenants.members": { method: "GET", path: "/embed/tenants/{externalId}/members", query: [], summary: "List the members of a tenant workspace" },
  "embed.tenants.plan": { method: "GET", path: "/embed/tenants/{externalId}/plan", query: [], summary: "Get the plan a tenant workspace runs" },
  "embed.tenants.remove": { method: "DELETE", path: "/embed/tenants/{externalId}", query: [], summary: "Delete a tenant workspace and everything in it" },
  "embed.tenants.removeChannel": { method: "DELETE", path: "/embed/tenants/{externalId}/channels/{channelId}", query: [], summary: "Disconnect one of a tenant workspace's channels" },
  "embed.tenants.removeMember": { method: "DELETE", path: "/embed/tenants/{externalId}/members/{userId}", query: [], summary: "Remove a member from a tenant workspace" },
  "embed.tenants.rotateKey": { method: "POST", path: "/embed/tenants/{externalId}/key", query: [], summary: "Replace a tenant workspace's API key" },
  "embed.tenants.setBranding": { method: "PUT", path: "/embed/tenants/{externalId}/branding", query: [], summary: "Set a tenant workspace's branding and connect-page options" },
  "embed.tenants.setMemberRole": { method: "PATCH", path: "/embed/tenants/{externalId}/members/{userId}", query: [], summary: "Change a member's role in a tenant workspace" },
  "embed.tenants.setPlan": { method: "PUT", path: "/embed/tenants/{externalId}/plan", query: [], summary: "Choose the plan of one tenant workspace" },
  "feeds.articles": { method: "GET", path: "/feeds/{id}/articles", query: ["search","posted","limit","offset"], summary: "List the articles a feed has listed" },
  "feeds.list": { method: "GET", path: "/feeds", query: [], summary: "List feeds" },
  "feeds.preview": { method: "GET", path: "/feeds/preview", query: ["url","template"], summary: "Read the newest items of a feed address without saving anything" },
  "feeds.remove": { method: "DELETE", path: "/feeds/{id}", query: [], summary: "Delete a feed" },
  "feeds.save": { method: "POST", path: "/feeds", query: [], summary: "Create or update a feed that turns new items into posts" },
  "feeds.sync": { method: "POST", path: "/feeds/{id}/sync", query: [], summary: "Read a feed now" },
  "ideas.create": { method: "POST", path: "/ideas", query: [], summary: "Save an idea" },
  "ideas.list": { method: "GET", path: "/ideas", query: ["groupId","search","used","tag","cursor","limit"], summary: "List the ideas library" },
  "inbox.answer": { method: "PUT", path: "/inbox/{id}/answer", query: [], summary: "Edit or delete (text null) our answer to a review" },
  "inbox.assign": { method: "POST", path: "/inbox/assign", query: [], summary: "Hand conversations to a member, or to nobody" },
  "inbox.labelMany": { method: "POST", path: "/inbox/labels/apply", query: [], summary: "Put a label on conversations, or take it off" },
  "inbox.labels.list": { method: "GET", path: "/inbox/labels", query: [], summary: "List the inbox labels, with how many conversations each holds" },
  "inbox.list": { method: "GET", path: "/inbox", query: ["state","channelId","clientId","postId","assignee","q","match","filters","sort","cursor","limit"], summary: "List inbox conversations, latest activity first" },
  "inbox.moderate": { method: "POST", path: "/inbox/moderate", query: [], summary: "Hide, unhide, delete, like or block the author of comments, at the platform" },
  "inbox.reply": { method: "POST", path: "/inbox/{id}/reply", query: [], summary: "Reply to the person's latest message, as the channel: in public, as a private message, or as the answer to a review" },
  "inbox.reviews": { method: "GET", path: "/inbox/reviews", query: ["rating","answered","cursor","limit"], summary: "List reviews, newest first" },
  "inbox.savedReplies.list": { method: "GET", path: "/inbox/saved-replies", query: ["q","collection","tag","clientId"], summary: "List the workspace's saved replies" },
  "inbox.setState": { method: "POST", path: "/inbox/state", query: [], summary: "Mark conversations done, reopen them, or snooze them until a time" },
  "inbox.thread": { method: "GET", path: "/inbox/{id}", query: [], summary: "One conversation with its messages" },
  "inboxIntel.stats": { method: "GET", path: "/analytics/inbox", query: ["from","to","channelId","clientId","timezone"], summary: "Inbox numbers: volume, reply times, SLA breaches, sentiment, comment score" },
  "info.me": { method: "GET", path: "/me", query: [], summary: "Who this key or token is: workspace, scopes, plan and timezone" },
  "info.postAnalytics": { method: "GET", path: "/analytics/posts/{id}", query: [], summary: "The latest numbers of one post, per channel" },
  "limits.channel": { method: "GET", path: "/channels/{id}/limits", query: [], summary: "What a channel's platform allows and how much is used" },
  "links.create": { method: "POST", path: "/links", query: [], summary: "Create a short link that is not tied to a post" },
  "links.list": { method: "GET", path: "/links", query: ["postId","limit","offset"], summary: "List short links with their clicks, newest first" },
  "links.remove": { method: "DELETE", path: "/links/{id}", query: [], summary: "Delete a short link" },
  "links.stats": { method: "GET", path: "/links/stats", query: ["id","from","to"], summary: "Clicks per day and referrer, for one link or all of them" },
  "lookup.profile": { method: "GET", path: "/lookup/profile", query: ["network","handle","clientId"], summary: "Look up the public profile of any account" },
  "media.get": { method: "GET", path: "/media/{id}", query: [], summary: "Get one file of the media library" },
  "media.importUrl": { method: "POST", path: "/media/import", query: [], summary: "Add a file to the media library from a public URL" },
  "media.list": { method: "GET", path: "/media", query: ["search","kind","cursor","limit","folderId","labelId","starred","used","clientId","submitted"], summary: "List the media library" },
  "media.remove": { method: "DELETE", path: "/media/{id}", query: [], summary: "Delete a file" },
  "media.update": { method: "PATCH", path: "/media/{id}", query: [], summary: "Rename a file or set its alt text" },
  "mediaJobs.adjust": { method: "POST", path: "/media/{id}/adjust", query: [], summary: "Convert a file to fit a platform's media limits" },
  "mediaJobs.clip": { method: "POST", path: "/media/{id}/clips", query: [], summary: "Cut short clips out of a video" },
  "mediaJobs.clips": { method: "GET", path: "/media/{id}/clips", query: [], summary: "List the clip jobs of a video" },
  "mediaJobs.clipsFromUrl": { method: "POST", path: "/media/clips-from-url", query: [], summary: "Import a video file from a link and cut clips from it" },
  "mediaJobs.editVideo": { method: "POST", path: "/media/edit", query: [], summary: "Edit videos into a new video" },
  "mediaJobs.job": { method: "GET", path: "/media/jobs/{id}", query: [], summary: "Get an editing job" },
  "mediaJobs.setThumbnail": { method: "POST", path: "/media/{id}/thumbnail", query: [], summary: "Choose a video's preview picture" },
  "mediaJobs.slideshow": { method: "POST", path: "/media/slideshow", query: [], summary: "Make a video of several pictures" },
  "mediaJobs.status": { method: "GET", path: "/media/{id}/status", query: [], summary: "Get the processing state of a file" },
  "mediaOrganise.files.move": { method: "POST", path: "/media/move", query: [], summary: "Move files into a folder" },
  "mediaOrganise.files.usedBy": { method: "GET", path: "/media/{id}/usage", query: [], summary: "List what uses a media file" },
  "mediaOrganise.folders.create": { method: "POST", path: "/media/folders", query: [], summary: "Create a media folder" },
  "mediaOrganise.folders.list": { method: "GET", path: "/media/folders", query: [], summary: "List the media library's folders" },
  "mediaOrganise.folders.remove": { method: "DELETE", path: "/media/folders/{id}", query: [], summary: "Delete a media folder" },
  "mediaOrganise.folders.update": { method: "PATCH", path: "/media/folders/{id}", query: [], summary: "Rename a media folder or move it under another" },
  "mediaOrganise.labels.apply": { method: "POST", path: "/media/labels/apply", query: [], summary: "Add or remove a label on several files" },
  "mediaOrganise.labels.list": { method: "GET", path: "/media/labels", query: [], summary: "List the media library's labels" },
  "mediaOrganise.labels.remove": { method: "DELETE", path: "/media/labels/{id}", query: [], summary: "Delete a media label" },
  "mediaOrganise.labels.save": { method: "POST", path: "/media/labels", query: [], summary: "Create or update a media label" },
  "members.list": { method: "GET", path: "/members", query: [], summary: "List the workspace's members" },
  "mentions.search": { method: "GET", path: "/channels/{channelId}/mentions", query: ["query"], summary: "Search accounts to mention from a channel" },
  "notifications.clear": { method: "POST", path: "/notifications/clear", query: [], summary: "Clear every notification" },
  "notifications.feed": { method: "GET", path: "/notifications", query: ["limit","before","category","severity","read","from","to"], summary: "List notifications" },
  "notifications.markRead": { method: "POST", path: "/notifications/read", query: [], summary: "Mark every notification as read" },
  "pause.get": { method: "GET", path: "/publishing/pause", query: [], summary: "Where publishing is paused" },
  "pause.pause": { method: "POST", path: "/publishing/pause", query: [], summary: "Pause all publishing for the workspace or one client" },
  "pause.resume": { method: "POST", path: "/publishing/resume", query: [], summary: "Resume publishing, and say what happens to posts whose time passed" },
  "postHistory.activity": { method: "GET", path: "/posts/{postId}/activity", query: [], summary: "List what happened to a post" },
  "postHistory.trash.list": { method: "GET", path: "/posts/trash", query: [], summary: "List the deleted posts still in the trash" },
  "postHistory.trash.purge": { method: "DELETE", path: "/posts/trash/{id}", query: [], summary: "Delete a post from the trash for good" },
  "postHistory.trash.restore": { method: "POST", path: "/posts/trash/{id}/restore", query: [], summary: "Restore a post from the trash" },
  "postHistory.versions.list": { method: "GET", path: "/posts/{postId}/versions", query: [], summary: "List the earlier versions of a post" },
  "postHistory.versions.restore": { method: "POST", path: "/posts/{postId}/versions/{id}/restore", query: [], summary: "Restore an earlier version of a post" },
  "postNotes.get": { method: "GET", path: "/posts/{id}/notes", query: [], summary: "Get a post's title, private notes and UTM values" },
  "postNotes.save": { method: "PUT", path: "/posts/{id}/notes", query: [], summary: "Set a post's title, private notes and UTM values" },
  "postRules.get": { method: "GET", path: "/posts/rules", query: [], summary: "Get the workspace's post rules and custom fields" },
  "postRules.setValues": { method: "PUT", path: "/posts/{postId}/fields", query: [], summary: "Set the custom fields of a post" },
  "posts.bulk": { method: "POST", path: "/posts/bulk", query: [], summary: "Create or update up to 100 posts in one call" },
  "posts.copy": { method: "POST", path: "/posts/{id}/copy", query: [], summary: "Copy a post to other clients as drafts" },
  "posts.count": { method: "GET", path: "/posts/count", query: ["from","to","status","channelId","channelIds","tagId","clientId","type","authorId","campaignId","awaitingApproverId","hasComments","fieldId","fieldValue"], summary: "Count the posts a list filter matches" },
  "posts.export": { method: "GET", path: "/posts/export", query: ["from","to","status","channelId","channelIds","tagId","clientId","type","authorId","campaignId","awaitingApproverId","hasComments","fieldId","fieldValue"], summary: "Export the posts a list filter matches as CSV" },
  "posts.get": { method: "GET", path: "/posts/{id}", query: [], summary: "Get one post" },
  "posts.list": { method: "GET", path: "/posts", query: ["from","to","status","channelId","channelIds","tagId","clientId","type","authorId","campaignId","awaitingApproverId","hasComments","fieldId","fieldValue","cursor","limit"], summary: "List posts" },
  "posts.patch": { method: "PATCH", path: "/posts/{id}", query: [], summary: "Change a post's time, status, settings or attachments" },
  "posts.remove": { method: "DELETE", path: "/posts/{id}", query: [], summary: "Move a post to the trash, or remove it from some of its channels" },
  "posts.reschedule": { method: "POST", path: "/posts/{id}/reschedule", query: [], summary: "Move a draft, scheduled or waiting post to another time" },
  "posts.retry": { method: "POST", path: "/posts/{id}/retry", query: [], summary: "Retry the failed channels of a post" },
  "posts.save": { method: "POST", path: "/posts", query: [], summary: "Create or update a post" },
  "posts.setRemote": { method: "PUT", path: "/posts/{id}/remote", query: [], summary: "Record the link of a published post the platform returned none for" },
  "posts.validate": { method: "POST", path: "/posts/validate", query: [], summary: "Check a post against each channel's rules without saving it" },
  "postStats.get": { method: "GET", path: "/analytics/posts/{postId}/history", query: ["days"], summary: "One post's numbers over time" },
  "postTags.add": { method: "POST", path: "/tags/{tagId}/posts", query: [], summary: "Add a tag to many posts, whatever their status" },
  "queue.bestTimes": { method: "GET", path: "/slots/best-times", query: ["channelId","goal","days","perDay"], summary: "Best times to post on a channel" },
  "queue.categories": { method: "GET", path: "/slots/categories", query: [], summary: "Categories (tags) used by posting times, with their pause state" },
  "queue.duplicate": { method: "POST", path: "/slots/{channelId}/duplicate", query: [], summary: "Copy a posting time to other weekdays" },
  "queue.move": { method: "POST", path: "/slots/{channelId}/move", query: [], summary: "Move a queued post to the top or the bottom of its channel's queue" },
  "queue.order": { method: "GET", path: "/slots/{channelId}/queue", query: ["tagId"], summary: "The queued posts of a channel in order" },
  "queue.pauseCategory": { method: "POST", path: "/slots/categories/pause", query: [], summary: "Pause or resume a category: its posting times are skipped while paused" },
  "queue.recommend": { method: "POST", path: "/slots/{channelId}/recommended", query: [], summary: "Use the recommended times as a channel's posting times" },
  "queue.setGoal": { method: "POST", path: "/slots/goals", query: [], summary: "Set a channel's weekly posting goal" },
  "queue.setZone": { method: "PUT", path: "/slots/{channelId}/timezone", query: [], summary: "Set the timezone a channel's posting times are read in" },
  "queue.shuffle": { method: "POST", path: "/slots/{channelId}/shuffle", query: [], summary: "Shuffle a channel's queued posts across their existing times" },
  "queue.status": { method: "GET", path: "/slots/queue", query: ["channelIds"], summary: "Queue status: goals, streaks and queue length per channel" },
  "recurring.create": { method: "POST", path: "/posts/series", query: [], summary: "Start a recurring series" },
  "recurring.list": { method: "GET", path: "/posts/series", query: [], summary: "List recurring series" },
  "recurring.remove": { method: "DELETE", path: "/posts/series/{id}", query: [], summary: "Skip the next occurrence, end a series, or delete it" },
  "recurring.update": { method: "PUT", path: "/posts/series/{id}", query: [], summary: "Change a series' rule and content" },
  "reports.generate": { method: "POST", path: "/reports/{id}/generate", query: [], summary: "Generate a report now" },
  "reports.list": { method: "GET", path: "/reports", query: [], summary: "List client reports" },
  "reports.runs": { method: "GET", path: "/reports/runs", query: ["reportId"], summary: "List generated reports, newest first" },
  "reviewLinks.create": { method: "POST", path: "/posts/review-links", query: [], summary: "Create a share link for a post, or for a client's posts awaiting approval" },
  "reviewLinks.list": { method: "GET", path: "/posts/review-links", query: [], summary: "List share links, newest first" },
  "reviewLinks.revoke": { method: "DELETE", path: "/posts/review-links/{id}", query: [], summary: "Revoke a share link" },
  "setTemplates.list": { method: "GET", path: "/sets/templates", query: [], summary: "List the content each channel set starts a new post with" },
  "setTemplates.save": { method: "POST", path: "/sets/templates", query: [], summary: "Store or replace the starting content of a channel set" },
  "signatures.list": { method: "GET", path: "/signatures", query: [], summary: "List signatures" },
  "signatures.remove": { method: "DELETE", path: "/signatures/{id}", query: [], summary: "Delete a signature" },
  "signatures.save": { method: "POST", path: "/signatures", query: [], summary: "Create or update a signature" },
  "slots.enqueue": { method: "POST", path: "/posts/{postId}/enqueue", query: [], summary: "Schedule a post at the next free slot of each of its channels" },
  "slots.list": { method: "GET", path: "/slots", query: [], summary: "List posting slots" },
  "slots.preview": { method: "GET", path: "/slots/preview", query: ["channelIds","count"], summary: "Preview the next free slots per channel" },
  "slots.set": { method: "PUT", path: "/slots/{channelId}", query: [], summary: "Replace the posting slots of a channel" },
  "snippets.list": { method: "GET", path: "/signatures/snippets", query: ["kind"], summary: "List snippets" },
  "snippets.remove": { method: "DELETE", path: "/signatures/snippets/{id}", query: [], summary: "Delete a snippet" },
  "snippets.save": { method: "POST", path: "/signatures/snippets", query: [], summary: "Create or update a snippet" },
  "tags.list": { method: "GET", path: "/tags", query: [], summary: "List tags" },
  "tags.remove": { method: "DELETE", path: "/tags/{id}", query: [], summary: "Delete a tag" },
  "tags.save": { method: "POST", path: "/tags", query: [], summary: "Create or update a tag" },
  "tasks.assignMany": { method: "POST", path: "/posts/tasks", query: [], summary: "Give a teammate the same task on up to 100 posts" },
  "tasks.create": { method: "POST", path: "/posts/{postId}/tasks", query: [], summary: "Give a teammate a task on a post" },
  "tasks.forPost": { method: "GET", path: "/posts/{postId}/tasks", query: [], summary: "List the tasks on a post" },
  "tasks.remove": { method: "DELETE", path: "/posts/tasks/{id}", query: [], summary: "Delete a task" },
  "tasks.update": { method: "PATCH", path: "/posts/tasks/{id}", query: [], summary: "Change a task, or mark it done" },
  "usage.get": { method: "GET", path: "/usage", query: [], summary: "The workspace's plan and what it has used of each limit" },
  "watermarks.apply": { method: "POST", path: "/media/{id}/watermark", query: [], summary: "Make a watermarked copy of a picture or video" },
  "watermarks.list": { method: "GET", path: "/media/watermarks", query: [], summary: "List the saved watermarks" },
  "webhooks.create": { method: "POST", path: "/webhooks", query: [], summary: "Add a webhook endpoint" },
  "webhooks.deliveries": { method: "GET", path: "/webhooks/{id}/deliveries", query: ["status","limit","cursor"], summary: "The delivery log of a webhook endpoint" },
  "webhooks.get": { method: "GET", path: "/webhooks/{id}", query: [], summary: "Get one webhook endpoint" },
  "webhooks.list": { method: "GET", path: "/webhooks", query: [], summary: "List the workspace's webhook endpoints" },
  "webhooks.redeliver": { method: "POST", path: "/webhooks/{id}/deliveries/{deliveryId}/redeliver", query: [], summary: "Send a delivery again" },
  "webhooks.remove": { method: "DELETE", path: "/webhooks/{id}", query: [], summary: "Delete a webhook endpoint" },
  "webhooks.rotateSecret": { method: "POST", path: "/webhooks/{id}/rotate-secret", query: [], summary: "Make a new signing secret" },
  "webhooks.test": { method: "POST", path: "/webhooks/{id}/test", query: [], summary: "Send a test event to a webhook endpoint" },
  "webhooks.update": { method: "PATCH", path: "/webhooks/{id}", query: [], summary: "Change a webhook endpoint" },
} as const;

/** `a[]=1&b[c]=2`: the bracket form the API reads arrays and objects from in a query string. */
function query(params: URLSearchParams, name: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (value instanceof Date) params.append(name, value.toISOString());
  else if (Array.isArray(value)) for (const item of value) query(params, `${name}[]`, item);
  else if (typeof value === "object")
    for (const [k, v] of Object.entries(value)) query(params, `${name}[${k}]`, v);
  else params.append(name, String(value));
}

/** The HTTP request of an operation: method, path under `/api/v1` with its query, and JSON body. */
export function buildRequest(
  id: OperationId,
  input: Record<string, unknown> = {},
): { method: string; path: string; body?: string } {
  const op = OPERATIONS[id];
  if (!op) throw new TypeError(`Unknown operation: ${id}`);
  const rest = { ...input };
  const path = op.path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = rest[name];
    if (value === undefined || value === null || value === "")
      throw new TypeError(`${id} needs ${name}`);
    delete rest[name];
    return encodeURIComponent(String(value));
  });
  const params = new URLSearchParams();
  const body: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(rest)) {
    if ((op.query as readonly string[]).includes(name)) query(params, name, value);
    else if (value !== undefined) body[name] = value;
  }
  const search = params.size ? `?${params}` : "";
  return {
    method: op.method,
    path: `${path}${search}`,
    ...(op.method !== "GET" && Object.keys(body).length && { body: JSON.stringify(body) }),
  };
}

export type Operations = {
  /** Advocacy leaderboard: points, shares and clicks per advocate */
  "advocacy.leaderboard": { input: ({ programId: string; from?: string; to?: string }); output: unknown };
  /** List advocacy stories */
  "advocacy.stories": { input: ({ programId: string; status?: "draft" | "published" | "archived" }); output: unknown };
  /** Create or update an advocacy story (a draft until published) */
  "advocacy.storySave": { input: ({ id?: string; programId: string; topicId?: string | null; title: string; url?: string | null; mediaId?: string | null; note?: string; segments?: (string)[]; shareFrom?: string | null; shareUntil?: string | null; disclosure?: string | null; lockText?: boolean; texts?: ({ network: "linkedin" | "x" | "facebook" | "threads" | "bluesky" | "mastodon"; text: string })[] }); output: unknown };
  /** Ask Indrava's assistant to draft or plan posts */
  "agent.ask": { input: ({ threadId?: string; text: string; channelIds?: (string)[] }); output: unknown };
  /** List the image and video generators and the credits left */
  "ai.generation": { input: undefined; output: unknown };
  /** Generate an image into the media library */
  "ai.image": { input: ({ prompt: string; aspect?: "1:1" | "4:5" | "16:9" | "9:16"; style?: string; generator?: string; clientId?: string }); output: unknown };
  /** Start generating a video into the media library */
  "ai.videoStart": { input: ({ generator?: string; prompt: string; orientation?: "vertical" | "horizontal"; voiceId?: string; mediaIds?: (string)[]; clientId?: string }); output: unknown };
  /** Get the state of a video generation */
  "ai.videoStatus": { input: ({ id: string }); output: unknown };
  /** Write alt text for pictures in the media library */
  "aiTools.altText": { input: ({ mediaIds: (string)[]; postText?: string }); output: unknown };
  /** Check a text for harmful content */
  "aiTools.check": { input: ({ text: string }); output: unknown };
  /** Write a post from a brief, a text or a web page */
  "aiTools.draft": { input: ({ brief?: string; text?: string; url?: string; channelIds?: (string)[]; thread?: boolean; autoHashtag?: boolean; hashtagCount?: number; hashtagPosition?: "end" | "start" }); output: unknown };
  /** Suggest hashtags for a post */
  "aiTools.hashtags": { input: ({ text: string; max?: number; position?: "end" | "start"; mediaIds?: (string)[] }); output: unknown };
  /** Change a post, or a passage of it, by any instruction */
  "aiTools.rewrite": { input: ({ text: string; selection?: string; instruction: string; command?: "rewrite" | "shorten" | "expand" | "tone" | "grammar" | "translate" | "continue" | "spintax" | "hook" | "hashtags" | "draft"; channelId?: string }); output: unknown };
  /** Predict how a draft will engage on a channel */
  "aiTools.score": { input: ({ text: string; channelId: string; at?: string; mediaIds?: (string)[] }); output: unknown };
  /** Transcribe an audio or video file */
  "aiTools.transcribe": { input: ({ name: string; mime: string; data: string; language?: string }); output: unknown };
  /** Translate a post into one or more languages */
  "aiTools.translate": { input: ({ text: string; languages: (string)[]; channelId?: string }); output: unknown };
  /** A channel's audience by age, gender, country, city and language */
  "analytics.audience": { input: ({ id: string }); output: unknown };
  /** The weekdays and hours whose posts did best in a period */
  "analytics.bestTime": { input: ({ from: string; to: string; timezone?: string; channelIds?: (string)[]; source?: "indrava" | "external" | "all" }); output: unknown };
  /** Hashtags, post types, lengths, hooks, authors, frequency and rates of a period */
  "analytics.breakdowns": { input: ({ from: string; to: string; timezone?: string; channelIds?: (string)[]; source?: "indrava" | "external" | "all" }); output: unknown };
  /** One channel's own platform numbers for its last 7, 30 or 90 days */
  "analytics.channel": { input: ({ id: string; days?: number }); output: unknown };
  /** Daily numbers per channel for a period */
  "analytics.channels": { input: ({ from: string; to: string; timezone?: string; channelIds?: (string)[]; source?: "indrava" | "external" | "all" }); output: unknown };
  /** Export one analytics table as CSV, Markdown or an Excel workbook */
  "analytics.export": { input: ({ from: string; to: string; timezone?: string; channelIds?: (string)[]; source?: "indrava" | "external" | "all"; table: "overview" | "channels" | "posts" | "bestTime" | "tags" | "insights" | "hashtags" | "audience"; format?: "csv" | "md" | "xlsx"; channelId?: string; days?: number }); output: unknown };
  /** The numbers of one post, found by its link */
  "analytics.lookup": { input: ({ url: string }); output: unknown };
  /** Totals for a period, with change against the period before */
  "analytics.overview": { input: ({ from: string; to: string; timezone?: string; channelIds?: (string)[]; source?: "indrava" | "external" | "all" }); output: unknown };
  /** Read posts made outside Indrava and the audience split now */
  "analytics.syncExternal": { input: undefined; output: unknown };
  /** Performance per tag in a period */
  "analytics.tags": { input: ({ from: string; to: string; timezone?: string; channelIds?: (string)[]; source?: "indrava" | "external" | "all" }); output: unknown };
  /** The best-performing posts of a period */
  "analytics.topPosts": { input: ({ from: string; to: string; timezone?: string; channelIds?: (string)[]; source?: "indrava" | "external" | "all"; limit?: number }); output: unknown };
  /** The weekly score and suggestions of each channel */
  "analyticsPrefs.takeaways": { input: undefined; output: unknown };
  /** Approve or reject a post that is awaiting approval */
  "approvals.decide": { input: ({ postId: string }) & ({ decision: "approved" | "rejected"; comment?: string }); output: unknown };
  /** Approve or reject up to 100 posts at once */
  "approvals.decideMany": { input: ({ postIds: (string)[]; decision: "approved" | "rejected"; comment?: string }); output: unknown };
  /** List approval requests (pending ones unless `status` says otherwise) */
  "approvals.list": { input: ({ status?: "pending" | "approved" | "rejected" | "withdrawn"; postId?: string; approverId?: string; clientId?: string; step?: number }) | undefined; output: ({ id: string; organizationId: string; postId: string; requestedBy: string; mode: "none" | "one" | "all"; assigneeIds: unknown; status: "pending" | "approved" | "rejected" | "withdrawn"; createdAt: string; decidedAt: string | null; workflowId: string | null; steps: unknown; step: number; policy: string | null; graceHours: number | null; remindedDayAt: string | null; remindedSoonAt: string | null; clientId: string | null; decisions: ({ id: string; organizationId: string; requestId: string; actorKind: "member" | "reviewer"; actorId: string; actorName: string | null; decision: "approved" | "rejected"; comment: string | null; step: number | null; elsewhere: boolean | null; createdAt: string })[] })[] };
  /** Submit up to 100 drafts for approval in one call */
  "approvals.requestMany": { input: ({ postIds: (string)[]; workflowId?: string; requestApproval?: boolean }); output: unknown };
  /** Submit a draft: for approval, or straight to the calendar when none is needed */
  "approvals.submit": { input: ({ postId: string }) & ({ assigneeIds?: (string)[]; workflowId?: string; requestApproval?: boolean }); output: unknown };
  /** Take a post back from approval: it becomes a draft again */
  "approvals.withdraw": { input: ({ postId: string }); output: unknown };
  /** People who gave an address in an automation flow */
  "automations.contacts": { input: ({ q?: string; ruleId?: string; limit?: number }) | undefined; output: unknown };
  /** Delete a published post at the platform (the post stays in Indrava) */
  "automations.deletePublished": { input: ({ id: string }) & ({ channelId?: string }); output: unknown };
  /** Edit the text of a published post at the platform */
  "automations.editPublished": { input: ({ id: string }) & ({ channelId?: string; text: string }); output: unknown };
  /** Quotes, reposts and plugs still to go out in a time range */
  "automations.followUps": { input: ({ from: string; to: string }); output: unknown };
  /** Automation run history across rules, filtered by rule, status and dates */
  "automations.history": { input: ({ ruleId?: string; status?: "pending" | "done" | "failed" | "skipped"; from?: string; to?: string; limit?: number; before?: string }) | undefined; output: unknown };
  /** List automation rules */
  "automations.list": { input: undefined; output: ({ id: string; organizationId: string; authorId: string | null; name: string; channelId: string | null; trigger: unknown; conditions: unknown; action: unknown; enabled: boolean; quietHours: unknown; activeSince: string; lastRunAt: string | null; createdAt: string; spec: unknown; position: number | null; pausedReason: string | null })[] };
  /** Per rule: triggered, sent, answered, failed, link clicks and each flow step */
  "automations.numbers": { input: undefined; output: unknown };
  /** Posts ranked by how many automation runs they brought */
  "automations.postRanking": { input: ({ ruleId?: string; limit?: number }) | undefined; output: unknown };
  /** Delete an automation rule and its run history */
  "automations.remove": { input: ({ id: string }); output: unknown };
  /** A rule's 50 newest runs: what it did, or why it could not */
  "automations.runs": { input: ({ ruleId: string }); output: unknown };
  /** Create an automation rule, or with `id` change one */
  "automations.save": { input: ({ name: string; channelId?: string; trigger: { type: "published" } | { type: "metric"; metric: "likes" | "reposts"; threshold: number; withinHours: number } | { type: "age"; hours: number } | { type: "feed_item"; feedId?: string } | { type: "comment"; match: "any" | "contains" | "word" | "exact"; keywords?: (string)[]; exclude?: (string)[] } | { type: "dm"; match: "any" | "contains" | "word" | "exact"; keywords?: (string)[]; exclude?: (string)[] } | { type: "story_reply"; match: "any" | "contains" | "word" | "exact"; keywords?: (string)[]; exclude?: (string)[] } | { type: "review"; minRating?: number; maxRating?: number } | { type: "follower" } | { type: "repost" }; conditions: { contains?: string; postIds?: (string)[] }; action: { type: "repost"; channelId?: string } | { type: "comment"; text: string; channelId?: string } | { type: "answer"; reply?: (string)[]; dm?: (string)[] } | { type: "notify" } | { type: "engine" } | { type: "recycle"; minIntervalDays: number; rewrite?: boolean }; quietHours?: { from: string; to: string } | null; enabled?: boolean; id?: string }); output: unknown };
  /** List link-in-bio pages with their public addresses */
  "bio.list": { input: undefined; output: unknown };
  /** Views, clicks and click-through of a bio page */
  "bio.stats": { input: ({ id: string; from: string; to: string }); output: unknown };
  /** Export broadcast groups and saved messages */
  "broadcasts.export": { input: undefined; output: unknown };
  /** Add partners to a group or remove some */
  "broadcasts.groups.change": { input: ({ id: string }) & ({ add?: (string)[]; remove?: (string)[] }); output: unknown };
  /** List broadcast groups */
  "broadcasts.groups.list": { input: undefined; output: unknown };
  /** Set a group's partners */
  "broadcasts.groups.members": { input: ({ id: string }) & ({ partnerIds: (string)[] }); output: unknown };
  /** Delete a broadcast group */
  "broadcasts.groups.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a broadcast group */
  "broadcasts.groups.save": { input: ({ id?: string; name: string; description?: string; clientId?: string | null; variables?: { [key: string]: string | number | boolean | null } }); output: unknown };
  /** Import broadcast groups and saved messages from JSON */
  "broadcasts.import": { input: ({ data: string; clientId?: string | null }); output: unknown };
  /** Get a saved broadcast message */
  "broadcasts.messages.get": { input: ({ id: string }); output: unknown };
  /** List saved broadcast messages */
  "broadcasts.messages.list": { input: undefined; output: unknown };
  /** Delete a saved broadcast message */
  "broadcasts.messages.remove": { input: ({ id: string }); output: unknown };
  /** Restore an earlier version of a saved message */
  "broadcasts.messages.restore": { input: ({ id: string }) & ({ version: number }); output: unknown };
  /** Create or update a saved broadcast message */
  "broadcasts.messages.save": { input: ({ id?: string; name: string; tags?: (string)[]; content?: string; embeds?: ({ [key: string]: unknown })[]; buttons?: ({ [key: string]: unknown })[]; clientId?: string | null }); output: unknown };
  /** List a saved message's versions */
  "broadcasts.messages.versions": { input: ({ id: string }); output: unknown };
  /** Export broadcast partners */
  "broadcasts.partners.export": { input: ({ format?: "csv" | "json"; groupId?: string }) | undefined; output: unknown };
  /** Import broadcast partners from CSV or JSON */
  "broadcasts.partners.import": { input: ({ format: "csv" | "json"; data: string; clientId?: string | null }); output: unknown };
  /** List broadcast partners */
  "broadcasts.partners.list": { input: undefined; output: unknown };
  /** Delete a broadcast partner */
  "broadcasts.partners.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a broadcast partner */
  "broadcasts.partners.save": { input: ({ id?: string; webhook?: string; name: string; server?: string; notes?: string; username?: string | null; avatarUrl?: string | null; roleIds?: (string)[]; pingHere?: boolean; pingEveryone?: boolean; locale?: string | null; variables?: { [key: string]: string | number | boolean | null }; enabled?: boolean; clientId?: string | null }); output: unknown };
  /** Send a test message to one partner */
  "broadcasts.partners.test": { input: ({ id: string }) & ({ text?: string }); output: unknown };
  /** Delete the message from every partner's server */
  "broadcasts.posts.deleteAll": { input: ({ postId: string }); output: unknown };
  /** Edit the message in every partner's server */
  "broadcasts.posts.editAll": { input: ({ postId: string }) & ({ parts: ({ text: string })[]; embeds?: string; buttons?: string; threadName?: string }); output: unknown };
  /** Resend to the partners that failed */
  "broadcasts.posts.retryFailed": { input: ({ postId: string }); output: unknown };
  /** Preview a broadcast for one partner */
  "broadcasts.preview": { input: ({ text?: string; embeds?: ({ [key: string]: unknown })[]; buttons?: ({ [key: string]: unknown })[]; threadName?: string; campaignId?: string; campaignVariables?: { [key: string]: string | number | boolean | null }; groupId?: string; partnerId: string }); output: unknown };
  /** List what each partner received */
  "broadcasts.sends.list": { input: ({ postId?: string; partnerId?: string; status?: "sent" | "failed" | "deleted"; limit?: number }) | undefined; output: unknown };
  /** Broadcast settings */
  "broadcasts.settings.get": { input: undefined; output: unknown };
  /** Change broadcast settings */
  "broadcasts.settings.save": { input: ({ deeplKey?: string | null; allowEveryone?: boolean; maxPartners?: number }); output: unknown };
  /** Add webhooks to a partner or a group */
  "broadcasts.webhooks.add": { input: ({ partnerId?: string; groupId?: string; urls: (string)[]; label?: string }); output: unknown };
  /** List extra broadcast webhooks */
  "broadcasts.webhooks.list": { input: undefined; output: unknown };
  /** Delete an extra broadcast webhook */
  "broadcasts.webhooks.remove": { input: ({ id: string }); output: unknown };
  /** Send a test message to one extra webhook */
  "broadcasts.webhooks.test": { input: ({ id: string }) & ({ text?: string }); output: unknown };
  /** Change an extra broadcast webhook */
  "broadcasts.webhooks.update": { input: ({ id: string }) & ({ label?: string; enabled?: boolean; webhook?: string }); output: unknown };
  /** Export the plan as a CSV */
  "bulk.export": { input: ({ format?: "YYYY-MM-DD HH:mm" | "DD/MM/YYYY" | "MM/DD/YYYY" | "ISO"; timezone?: string; status?: ("draft" | "scheduled" | "pending_approval")[]; from?: string; to?: string; channelIds?: (string)[]; clientId?: string; tagId?: string }) | undefined; output: unknown };
  /** Import many posts from a CSV or a list of rows */
  "bulk.import": { input: ({ csv?: string; rows?: ({ line?: number; id?: string; text?: string; date?: string; time?: string; timezone?: string; draft?: string; client?: string; tags?: string; channels?: string; firstComment?: string; link?: string; media?: ({ url: string; alt?: string })[]; mediaIds?: (string)[]; thumbnailUrl?: string; settings?: { [key: string]: string } })[]; format?: "YYYY-MM-DD HH:mm" | "DD/MM/YYYY" | "MM/DD/YYYY" | "ISO"; mode?: "draft" | "schedule" | "queue"; timezone?: string; dryRun?: boolean; allOrNothing?: boolean; batchKey?: string }); output: unknown };
  /** Download the CSV template for bulk import */
  "bulk.template": { input: ({ format?: "YYYY-MM-DD HH:mm" | "DD/MM/YYYY" | "MM/DD/YYYY" | "ISO" }) | undefined; output: unknown };
  /** Connect a channel with credential fields */
  "channels.connect": { input: ({ provider: string; credentials: { [key: string]: string } }); output: unknown };
  /** Pause a channel */
  "channels.disable": { input: ({ id: string }) & ({ reason?: string }); output: unknown };
  /** Resume a paused channel */
  "channels.enable": { input: ({ id: string }); output: unknown };
  /** List the choices of a live settings field */
  "channels.fieldOptions": { input: ({ channelId: string; field: string; query?: string; settings?: { [key: string]: unknown } }); output: unknown };
  /** Get one channel with its platform's rules */
  "channels.get": { input: ({ id: string }); output: unknown };
  /** What removing or pausing a channel touches */
  "channels.impact": { input: ({ id: string }); output: unknown };
  /** List connected channels */
  "channels.list": { input: ({ clientId?: string }) | undefined; output: ({ id: string; provider: string; name: string; handle: string | null; avatarUrl: string | null; status: "active" | "needs_reauth" | "disabled"; clientId: string | null })[] };
  /** List the platforms Indrava can post to */
  "channels.providers": { input: undefined; output: unknown };
  /** Remove a channel */
  "channels.remove": { input: ({ id: string }); output: unknown };
  /** Give a channel a display name of your own */
  "channels.rename": { input: ({ id: string }) & ({ name: string | null }); output: unknown };
  /** Save a channel's own preferences */
  "channels.setPreferences": { input: ({ id: string }) & ({ settings: { [key: string]: string | number | boolean | (string)[] | null } }); output: unknown };
  /** Replace the credentials of a channel that connects with fields */
  "channels.updateCredentials": { input: ({ id: string }) & ({ credentials: { [key: string]: string } }); output: unknown };
  /** List channel sets */
  "channelSets.list": { input: undefined; output: ({ id: string; organizationId: string; name: string; channelIds: (string)[] })[] };
  /** Delete a channel set */
  "channelSets.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a channel set */
  "channelSets.save": { input: ({ id?: string; name: string; channelIds: (string)[] }); output: unknown };
  /** List clients */
  "clients.list": { input: undefined; output: ({ id: string; organizationId: string; name: string; createdAt: string })[] };
  /** Comment on a post, or on a passage of it, or suggest an edit */
  "comments.add": { input: ({ postId: string }) & ({ body: string; parentId?: string; quote?: string; suggestion?: string; mentionIds?: (string)[]; internal?: boolean }); output: unknown };
  /** Edit your own comment */
  "comments.edit": { input: ({ id: string }) & ({ body: string; mentionIds?: (string)[] }); output: unknown };
  /** List a post's comments */
  "comments.list": { input: ({ postId: string }); output: unknown };
  /** Delete your own comment (or any, for those who manage the workspace) */
  "comments.remove": { input: ({ id: string }); output: unknown };
  /** Reply to a comment */
  "comments.reply": { input: ({ id: string }) & ({ body: string; mentionIds?: (string)[]; internal?: boolean }); output: unknown };
  /** Settle or reopen a comment thread */
  "comments.resolve": { input: ({ id: string }) & ({ resolved: boolean }); output: unknown };
  /** Accept or reject a suggested edit */
  "comments.suggestion": { input: ({ id: string }) & ({ accept: boolean }); output: unknown };
  /** Follow a public account as a competitor */
  "competitors.add": { input: ({ network: string; handle: string; clientId?: string | null }); output: unknown };
  /** List the followed competitors with their numbers */
  "competitors.list": { input: undefined; output: unknown };
  /** Finish an OAuth connection after the sign-in */
  "connections.complete": { input: ({ connectionId: string; remoteIds?: (string)[] }); output: unknown };
  /** Create a one-hour link that lets someone without an account connect a channel */
  "connections.inviteLink.create": { input: ({ provider: string; clientId?: string; redirectUrl?: string }); output: unknown };
  /** List the connect links that still work */
  "connections.inviteLink.list": { input: undefined; output: unknown };
  /** Stop a connect link from working */
  "connections.inviteLink.revoke": { input: ({ id: string }); output: unknown };
  /** Get a hosted link that signs a channel in again */
  "connections.reconnect": { input: ({ channelId: string }); output: unknown };
  /** Get the sign-in URL that connects a channel on an OAuth platform */
  "connections.start": { input: ({ provider: string; fields?: { [key: string]: string } }); output: unknown };
  /** Live state of a channel's connection */
  "connections.status": { input: ({ channelId: string }); output: unknown };
  /** Render a template into library images */
  "designs.render": { input: ({ templateId: string; inputs?: { [key: string]: string }; format?: "png" | "jpeg"; clientId?: string }); output: unknown };
  /** Get the state of a render */
  "designs.renderStatus": { input: ({ id: string }); output: unknown };
  /** List design templates */
  "designs.templates.list": { input: undefined; output: unknown };
  /** Add a member to a tenant workspace */
  "embed.tenants.addMember": { input: ({ externalId: string }) & ({ userExternalId: string; role: "org:admin" | "org:member" | "org:editor" | "org:approver" | "org:client_reviewer" }); output: unknown };
  /** Get a tenant workspace's branding and connect-page options */
  "embed.tenants.branding": { input: ({ externalId: string }); output: unknown };
  /** List a tenant workspace's channels */
  "embed.tenants.channels": { input: ({ externalId: string }); output: unknown };
  /** Get a one-hour link where your customer connects a channel */
  "embed.tenants.connectUrl": { input: ({ externalId: string }) & ({ provider: string; redirectUrl?: string }); output: unknown };
  /** Create (or update) a workspace for one of your customers */
  "embed.tenants.create": { input: ({ externalId: string; name: string; webhookUrl?: string }); output: unknown };
  /** Read a tenant workspace's AI credit balance */
  "embed.tenants.credits": { input: ({ externalId: string }); output: unknown };
  /** List the workspaces you created for your customers */
  "embed.tenants.list": { input: undefined; output: unknown };
  /** List the members of a tenant workspace */
  "embed.tenants.members": { input: ({ externalId: string }); output: unknown };
  /** Get the plan a tenant workspace runs */
  "embed.tenants.plan": { input: ({ externalId: string }); output: unknown };
  /** Delete a tenant workspace and everything in it */
  "embed.tenants.remove": { input: ({ externalId: string }); output: unknown };
  /** Disconnect one of a tenant workspace's channels */
  "embed.tenants.removeChannel": { input: ({ externalId: string; channelId: string }); output: unknown };
  /** Remove a member from a tenant workspace */
  "embed.tenants.removeMember": { input: ({ externalId: string; userId: string }); output: unknown };
  /** Replace a tenant workspace's API key */
  "embed.tenants.rotateKey": { input: ({ externalId: string }); output: unknown };
  /** Set a tenant workspace's branding and connect-page options */
  "embed.tenants.setBranding": { input: ({ externalId: string }) & ({ name: string | null; logoUrl: string | null; faviconUrl: string | null; accentLight: string | null; accentDark: string | null; supportEmail: string | null; connectProviders: (string)[] | null; hideIndrava: boolean }); output: unknown };
  /** Change a member's role in a tenant workspace */
  "embed.tenants.setMemberRole": { input: ({ externalId: string; userId: string }) & ({ role: "org:admin" | "org:member" | "org:editor" | "org:approver" | "org:client_reviewer" }); output: unknown };
  /** Choose the plan of one tenant workspace */
  "embed.tenants.setPlan": { input: ({ externalId: string }) & ({ plan: "free" | "solo" | "team" | "agency" | null }); output: unknown };
  /** List the articles a feed has listed */
  "feeds.articles": { input: ({ id: string; search?: string; posted?: "all" | "posted" | "unposted"; limit?: number; offset?: number }); output: unknown };
  /** List feeds */
  "feeds.list": { input: undefined; output: ({ id: string; organizationId: string; authorId: string | null; name: string; url: string; channelIds: unknown; template: string; mode: string; includeImage: boolean; intervalMinutes: number; enabled: boolean; postLatest: boolean; aiWrite: boolean; allChannels: boolean; etag: string | null; lastModified: string | null; lastPolledAt: string | null; lastError: string | null; failingSince: string | null; retryAt: string | null; shortenToFit: boolean | null; draftReason: string | null; draftProblem: unknown; targetSettings: unknown; tagId: string | null; generateImage: boolean; dripTemplateId: string | null; createdAt: string })[] };
  /** Read the newest items of a feed address without saving anything */
  "feeds.preview": { input: ({ url: string; template?: string }); output: unknown };
  /** Delete a feed */
  "feeds.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a feed that turns new items into posts */
  "feeds.save": { input: ({ id?: string; name: string; url: string; channelIds: (string)[]; template?: string; mode?: "draft" | "queue" | "publish"; includeImage?: boolean; intervalMinutes?: number; enabled?: boolean; postLatest?: boolean; shortenToFit?: boolean; aiWrite?: boolean; allChannels?: boolean; tagId?: string | null; dripTemplateId?: string | null; generateImage?: boolean; targetSettings?: { [key: string]: { [key: string]: unknown } } }); output: unknown };
  /** Read a feed now */
  "feeds.sync": { input: ({ id: string }); output: unknown };
  /** Save an idea */
  "ideas.create": { input: ({ title?: string | null; text?: string; notes?: string | null; mediaIds?: (string)[]; tags?: (string)[]; groupId?: string | null; clientId?: string | null; sourceUrl?: string | null }); output: { id: string } };
  /** List the ideas library */
  "ideas.list": { input: ({ groupId?: string; search?: string; used?: boolean; tag?: string; cursor?: string; limit?: number }) | undefined; output: unknown };
  /** Edit or delete (text null) our answer to a review */
  "inbox.answer": { input: ({ id: string }) & ({ text: string | null }); output: unknown };
  /** Hand conversations to a member, or to nobody */
  "inbox.assign": { input: ({ ids: (string)[]; assigneeId: string | null }); output: unknown };
  /** Put a label on conversations, or take it off */
  "inbox.labelMany": { input: ({ ids: (string)[]; labelId: string; remove?: boolean }); output: unknown };
  /** List the inbox labels, with how many conversations each holds */
  "inbox.labels.list": { input: undefined; output: unknown };
  /** List inbox conversations, latest activity first */
  "inbox.list": { input: ({ state?: "open" | "done" | "snoozed" | "all"; channelId?: string; clientId?: string; postId?: string; assignee?: string; q?: string; match?: "all" | "any"; filters?: ({ field: "kind" | "channel" | "client" | "label" | "assignee" | "rating" | "replied" | "saved" | "unread" | "from" | "to" | "post" | "case" | "sentiment" | "language" | "spam"; value: (string)[] })[]; sort?: "newest" | "oldest"; cursor?: string; limit?: number }) | undefined; output: ({ id: string; channelId: string; authorName: string; authorHandle: string | null; authorAvatarUrl: string | null; postId: string | null; state: "open" | "done" | "snoozed"; snoozedUntil: string | null; assigneeId: string | null; preview: string; lastMessageAt: string; kind: string | null; saved: boolean; unread: boolean; rating: number | null; windowClosedAt: string | null; casePriority: string | null; caseStatus: string | null; contactId: string | null; provider: string; channelName: string; clientId: string | null; labelIds: (string)[] })[] };
  /** Hide, unhide, delete, like or block the author of comments, at the platform */
  "inbox.moderate": { input: ({ messageIds?: (string)[]; conversationIds?: (string)[]; action: "hide" | "unhide" | "delete" | "like" | "unlike" | "block" }); output: unknown };
  /** Reply to the person's latest message, as the channel: in public, as a private message, or as the answer to a review */
  "inbox.reply": { input: ({ id: string }) & ({ text: string; done?: boolean }); output: unknown };
  /** List reviews, newest first */
  "inbox.reviews": { input: ({ rating?: (number)[]; answered?: boolean; cursor?: string; limit?: number }) | undefined; output: ({ id: string; channelId: string; authorName: string; authorHandle: string | null; state: "open" | "done" | "snoozed"; preview: string; lastMessageAt: string; rating: number | null; provider: string; channelName: string; clientId: string | null; labelIds: (string)[] })[] };
  /** List the workspace's saved replies */
  "inbox.savedReplies.list": { input: ({ q?: string; collection?: string; tag?: string; clientId?: string }) | undefined; output: ({ id: string; organizationId: string; title: string; body: string; createdAt: string; collection: string | null; ownerId: string | null; tags: unknown; clientId: string | null })[] };
  /** Mark conversations done, reopen them, or snooze them until a time */
  "inbox.setState": { input: ({ ids: (string)[]; state: "open" | "done" } | { ids: (string)[]; state: "snoozed"; until: string }); output: unknown };
  /** One conversation with its messages */
  "inbox.thread": { input: ({ id: string }); output: unknown };
  /** Inbox numbers: volume, reply times, SLA breaches, sentiment, comment score */
  "inboxIntel.stats": { input: ({ from: string; to: string; channelId?: string; clientId?: string; timezone?: string }); output: unknown };
  /** Who this key or token is: workspace, scopes, plan and timezone */
  "info.me": { input: undefined; output: { organizationId: string; userId: string; via: "api_key" | "oauth"; role?: string | null; scopes: (string)[]; mayPublish: boolean; plan: string; limits?: { [key: string]: number | null }; timezone: string; clients?: "all" | (string)[] } };
  /** The latest numbers of one post, per channel */
  "info.postAnalytics": { input: ({ id: string }); output: unknown };
  /** What a channel's platform allows and how much is used */
  "limits.channel": { input: ({ id: string }); output: unknown };
  /** Create a short link that is not tied to a post */
  "links.create": { input: ({ url: string; slug?: string; utm?: { source?: string; medium?: string; campaign?: string; term?: string; content?: string } }); output: unknown };
  /** List short links with their clicks, newest first */
  "links.list": { input: ({ postId?: string; limit?: number; offset?: number }) | undefined; output: ({ id: string; slug: string; url: string; utm: unknown; postId: string | null; channelId: string | null; createdAt: string; clicks: number; shortUrl: string })[] };
  /** Delete a short link */
  "links.remove": { input: ({ id: string }); output: unknown };
  /** Clicks per day and referrer, for one link or all of them */
  "links.stats": { input: ({ id?: string; from: string; to: string }); output: unknown };
  /** Look up the public profile of any account */
  "lookup.profile": { input: ({ network: string; handle: string; clientId?: string }); output: unknown };
  /** Get one file of the media library */
  "media.get": { input: ({ id: string }); output: { id: string; organizationId: string; name: string; mime: string; size: number; alt: string | null; width: number | null; height: number | null; durationMs: number | null; frames: number | null; clientId: string | null; createdAt: string; url: string; thumbnailUrl: string | null } };
  /** Add a file to the media library from a public URL */
  "media.importUrl": { input: ({ url: string; clientId?: string; folderId?: string; credit?: string; sourceUrl?: string; alt?: string; note?: string }); output: { id: string; organizationId: string; name: string; mime: string; size: number; alt: string | null; width: number | null; height: number | null; durationMs: number | null; frames: number | null; clientId: string | null; createdAt: string; url: string; thumbnailUrl: string | null } };
  /** List the media library */
  "media.list": { input: ({ search?: string; kind?: "image" | "video" | "audio" | "document"; cursor?: string; limit?: number; folderId?: string; labelId?: string; starred?: boolean; used?: boolean; clientId?: string; submitted?: boolean }) | undefined; output: ({ id: string; organizationId: string; name: string; mime: string; size: number; alt: string | null; width: number | null; height: number | null; durationMs: number | null; frames: number | null; clientId: string | null; createdAt: string; url: string; thumbnailUrl: string | null })[] };
  /** Delete a file */
  "media.remove": { input: ({ id: string }) & ({ force?: boolean }); output: unknown };
  /** Rename a file or set its alt text */
  "media.update": { input: ({ id: string }) & ({ name?: string; alt?: string | null; clientId?: string | null }); output: unknown };
  /** Convert a file to fit a platform's media limits */
  "mediaJobs.adjust": { input: ({ id: string }) & ({ provider: string; replace?: boolean }); output: unknown };
  /** Cut short clips out of a video */
  "mediaJobs.clip": { input: ({ id: string }) & ({ segments?: ({ startMs: number; endMs: number })[]; seconds?: number; max?: number; vertical?: boolean; findMoments?: boolean; captions?: boolean; language?: string }); output: unknown };
  /** List the clip jobs of a video */
  "mediaJobs.clips": { input: ({ id: string }); output: unknown };
  /** Import a video file from a link and cut clips from it */
  "mediaJobs.clipsFromUrl": { input: ({ url: string; clientId?: string; draftChannelIds?: (string)[]; segments?: ({ startMs: number; endMs: number })[]; seconds?: number; max?: number; vertical?: boolean; findMoments?: boolean; captions?: boolean; language?: string }); output: unknown };
  /** Edit videos into a new video */
  "mediaJobs.editVideo": { input: ({ clips: ({ mediaId: string; startMs: number; endMs: number })[]; mute?: boolean; audioMediaId?: string; ratio?: "1:1" | "4:5" | "9:16" | "16:9" | "4:3"; rotate?: 0 | 90 | 180 | 270; flip?: "h" | "v" | "both"; speed?: number; texts?: ({ text: string; startMs: number; endMs: number; fx: number; fy: number; sizePct: number; color: string })[]; coverMs?: number }); output: unknown };
  /** Get an editing job */
  "mediaJobs.job": { input: ({ id: string }); output: unknown };
  /** Choose a video's preview picture */
  "mediaJobs.setThumbnail": { input: ({ id: string }) & ({ atMs?: number; mediaId?: string }); output: unknown };
  /** Make a video of several pictures */
  "mediaJobs.slideshow": { input: ({ mediaIds: (string)[]; secondsPerImage: number; transition: "none" | "fade" | "slide"; ratio: "1:1" | "9:16" | "16:9" | "4:5"; audioMediaId?: string }); output: unknown };
  /** Get the processing state of a file */
  "mediaJobs.status": { input: ({ id: string }); output: unknown };
  /** Move files into a folder */
  "mediaOrganise.files.move": { input: ({ mediaIds: (string)[]; folderId: string | null }); output: unknown };
  /** List what uses a media file */
  "mediaOrganise.files.usedBy": { input: ({ id: string }); output: unknown };
  /** Create a media folder */
  "mediaOrganise.folders.create": { input: ({ name: string; parentId?: string | null; clientId?: string | null }); output: unknown };
  /** List the media library's folders */
  "mediaOrganise.folders.list": { input: undefined; output: ({ id: string; organizationId: string; name: string; parentId: string | null; clientId: string | null; createdAt: string; files: number })[] };
  /** Delete a media folder */
  "mediaOrganise.folders.remove": { input: ({ id: string }); output: unknown };
  /** Rename a media folder or move it under another */
  "mediaOrganise.folders.update": { input: ({ id: string }) & ({ name?: string; parentId?: string | null }); output: unknown };
  /** Add or remove a label on several files */
  "mediaOrganise.labels.apply": { input: ({ labelId: string; mediaIds: (string)[]; remove?: boolean }); output: unknown };
  /** List the media library's labels */
  "mediaOrganise.labels.list": { input: undefined; output: ({ id: string; organizationId: string; name: string; color: string; files: number })[] };
  /** Delete a media label */
  "mediaOrganise.labels.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a media label */
  "mediaOrganise.labels.save": { input: ({ id?: string; name: string; color: string }); output: unknown };
  /** List the workspace's members */
  "members.list": { input: undefined; output: unknown };
  /** Search accounts to mention from a channel */
  "mentions.search": { input: ({ channelId: string; query: string }); output: unknown };
  /** Clear every notification */
  "notifications.clear": { input: undefined; output: unknown };
  /** List notifications */
  "notifications.feed": { input: ({ limit?: number; before?: string; category?: "publishing" | "approvals" | "team" | "inbox" | "account" | "growth"; severity?: "urgent" | "important" | "routine"; read?: "all" | "unread" | "read"; from?: string; to?: string }) | undefined; output: unknown };
  /** Mark every notification as read */
  "notifications.markRead": { input: undefined; output: unknown };
  /** Where publishing is paused */
  "pause.get": { input: undefined; output: unknown };
  /** Pause all publishing for the workspace or one client */
  "pause.pause": { input: ({ clientId?: string | null; reason?: string }); output: unknown };
  /** Resume publishing, and say what happens to posts whose time passed */
  "pause.resume": { input: ({ clientId?: string | null; overdue: "publish_now" | "next_slots" | "drafts" }); output: unknown };
  /** List what happened to a post */
  "postHistory.activity": { input: ({ postId: string }); output: unknown };
  /** List the deleted posts still in the trash */
  "postHistory.trash.list": { input: undefined; output: unknown };
  /** Delete a post from the trash for good */
  "postHistory.trash.purge": { input: ({ id: string }); output: unknown };
  /** Restore a post from the trash */
  "postHistory.trash.restore": { input: ({ id: string }) & ({ to?: "draft" | "original" }); output: { id: string; status: "draft" | "pending_approval" | "scheduled" | "publishing" | "published" | "failed" } };
  /** List the earlier versions of a post */
  "postHistory.versions.list": { input: ({ postId: string }); output: unknown };
  /** Restore an earlier version of a post */
  "postHistory.versions.restore": { input: ({ postId: string; id: string }); output: { id: string } };
  /** Get a post's title, private notes and UTM values */
  "postNotes.get": { input: ({ id: string }); output: { title: string | null; notes: string | null; utm: { source?: string; medium?: string; campaign?: string; term?: string; content?: string } | null } };
  /** Set a post's title, private notes and UTM values */
  "postNotes.save": { input: ({ id: string }) & ({ title?: string | null; notes?: string | null; utm?: { source?: string; medium?: string; campaign?: string; term?: string; content?: string } | null }); output: { title: string | null; notes: string | null; utm: { source?: string; medium?: string; campaign?: string; term?: string; content?: string } | null } };
  /** Get the workspace's post rules and custom fields */
  "postRules.get": { input: undefined; output: unknown };
  /** Set the custom fields of a post */
  "postRules.setValues": { input: ({ postId: string }) & ({ values: { [key: string]: string | null } }); output: unknown };
  /** Create or update up to 100 posts in one call */
  "posts.bulk": { input: ({ posts: ({ id?: string; parts: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number; mediaUrls?: (string)[] })[]; targets: ({ channelId: string; parts?: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number; mediaUrls?: (string)[] })[] | null; settings?: { [key: string]: unknown } })[]; action: "draft" | "schedule" | "now"; scheduledAt?: string; tagIds?: (string)[]; clientId?: string | null; aiGenerated?: boolean; idempotencyKey?: string; allowDuplicate?: boolean })[] }); output: unknown };
  /** Copy a post to other clients as drafts */
  "posts.copy": { input: ({ id: string }) & ({ clients: ({ clientId: string; scheduledAt?: string })[] }); output: unknown };
  /** Count the posts a list filter matches */
  "posts.count": { input: ({ from?: string; to?: string; status?: ("draft" | "pending_approval" | "scheduled" | "publishing" | "published" | "failed")[]; channelId?: string; channelIds?: (string)[]; tagId?: string; clientId?: string; type?: "post" | "reel" | "story" | "short" | "poll" | "article"; authorId?: string; campaignId?: string; awaitingApproverId?: string; hasComments?: boolean; fieldId?: string; fieldValue?: string }) | undefined; output: { total: number } };
  /** Export the posts a list filter matches as CSV */
  "posts.export": { input: ({ from?: string; to?: string; status?: ("draft" | "pending_approval" | "scheduled" | "publishing" | "published" | "failed")[]; channelId?: string; channelIds?: (string)[]; tagId?: string; clientId?: string; type?: "post" | "reel" | "story" | "short" | "poll" | "article"; authorId?: string; campaignId?: string; awaitingApproverId?: string; hasComments?: boolean; fieldId?: string; fieldValue?: string }) | undefined; output: { filename: string; count: number; csv: string } };
  /** Get one post */
  "posts.get": { input: ({ id: string }); output: { id: string; organizationId: string; authorId: string | null; parts: unknown; status: "draft" | "pending_approval" | "scheduled" | "publishing" | "published" | "failed"; scheduledAt: string | null; clientId: string | null; aiGenerated: boolean; recycledFromId: string | null; idempotencyKey: string | null; source: string | null; draftReason: string | null; draftProblem: unknown; createdAt: string; updatedAt: string; targets: ({ id: string; organizationId: string; postId: string; channelId: string; parts: unknown; settings: unknown; status: "pending" | "publishing" | "published" | "failed"; published: unknown; notBefore: string | null; remoteUrl: string | null; error: string | null; errorCode: string | null; errorParams: unknown; attempts: number; publishedAt: string | null; pending: unknown })[]; tagIds: (string)[] } };
  /** List posts */
  "posts.list": { input: ({ from?: string; to?: string; status?: ("draft" | "pending_approval" | "scheduled" | "publishing" | "published" | "failed")[]; channelId?: string; channelIds?: (string)[]; tagId?: string; clientId?: string; type?: "post" | "reel" | "story" | "short" | "poll" | "article"; authorId?: string; campaignId?: string; awaitingApproverId?: string; hasComments?: boolean; fieldId?: string; fieldValue?: string; cursor?: string; limit?: number }) | undefined; output: ({ id: string; organizationId: string; authorId: string | null; parts: unknown; status: "draft" | "pending_approval" | "scheduled" | "publishing" | "published" | "failed"; scheduledAt: string | null; clientId: string | null; aiGenerated: boolean; recycledFromId: string | null; idempotencyKey: string | null; source: string | null; draftReason: string | null; draftProblem: unknown; createdAt: string; updatedAt: string; targets: ({ id: string; organizationId: string; postId: string; channelId: string; parts: unknown; settings: unknown; status: "pending" | "publishing" | "published" | "failed"; published: unknown; notBefore: string | null; remoteUrl: string | null; error: string | null; errorCode: string | null; errorParams: unknown; attempts: number; publishedAt: string | null; pending: unknown })[]; tagIds: (string)[]; seriesId: string | null })[] };
  /** Change a post's time, status, settings or attachments */
  "posts.patch": { input: ({ id: string }) & ({ action?: "draft" | "schedule" | "now"; scheduledAt?: string; targets?: ({ channelId: string; settings: { [key: string]: unknown } })[]; mediaIds?: (string)[]; text?: string; targetIds?: (string)[] }); output: { id: string } };
  /** Move a post to the trash, or remove it from some of its channels */
  "posts.remove": { input: ({ id: string }) & ({ targetIds?: (string)[] }); output: unknown };
  /** Move a draft, scheduled or waiting post to another time */
  "posts.reschedule": { input: ({ id: string }) & ({ scheduledAt: string }); output: { id: string; status: "draft" | "scheduled" | "pending_approval" } };
  /** Retry the failed channels of a post */
  "posts.retry": { input: ({ id: string }); output: unknown };
  /** Create or update a post */
  "posts.save": { input: ({ id?: string; parts: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number; mediaUrls?: (string)[] })[]; targets: ({ channelId: string; parts?: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number; mediaUrls?: (string)[] })[] | null; settings?: { [key: string]: unknown } })[]; action: "draft" | "schedule" | "now"; scheduledAt?: string; tagIds?: (string)[]; clientId?: string | null; aiGenerated?: boolean; idempotencyKey?: string; allowDuplicate?: boolean }); output: { id: string; previewUrl?: string } };
  /** Record the link of a published post the platform returned none for */
  "posts.setRemote": { input: ({ id: string }) & ({ targetId: string; part?: number; remoteId?: string; remoteUrl: string }); output: unknown };
  /** Check a post against each channel's rules without saving it */
  "posts.validate": { input: ({ parts: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[]; targets: ({ channelId: string; parts?: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[] | null; settings?: { [key: string]: unknown } })[] }); output: unknown };
  /** One post's numbers over time */
  "postStats.get": { input: ({ postId: string; days?: 7 | 30 | 90 }); output: unknown };
  /** Add a tag to many posts, whatever their status */
  "postTags.add": { input: ({ tagId: string }) & ({ postIds: (string)[] }); output: unknown };
  /** Best times to post on a channel */
  "queue.bestTimes": { input: ({ channelId: string; goal?: "engagement" | "reach" | "clicks"; days?: (number)[]; perDay?: number }); output: unknown };
  /** Categories (tags) used by posting times, with their pause state */
  "queue.categories": { input: undefined; output: unknown };
  /** Copy a posting time to other weekdays */
  "queue.duplicate": { input: ({ channelId: string }) & ({ weekday: number; time: string; toWeekdays: (number)[] }); output: unknown };
  /** Move a queued post to the top or the bottom of its channel's queue */
  "queue.move": { input: ({ channelId: string }) & ({ postId: string; to: "top" | "bottom" }); output: unknown };
  /** The queued posts of a channel in order */
  "queue.order": { input: ({ channelId: string; tagId?: string }); output: unknown };
  /** Pause or resume a category: its posting times are skipped while paused */
  "queue.pauseCategory": { input: ({ tagId: string; paused: boolean }); output: unknown };
  /** Use the recommended times as a channel's posting times */
  "queue.recommend": { input: ({ channelId: string }) & ({ mode?: "replace" | "add"; perDay?: number; goal?: "engagement" | "reach" | "clicks" }); output: unknown };
  /** Set a channel's weekly posting goal */
  "queue.setGoal": { input: ({ channelId: string; perWeek: number }); output: unknown };
  /** Set the timezone a channel's posting times are read in */
  "queue.setZone": { input: ({ channelId: string }) & ({ timezone: string | null }); output: unknown };
  /** Shuffle a channel's queued posts across their existing times */
  "queue.shuffle": { input: ({ channelId: string }); output: unknown };
  /** Queue status: goals, streaks and queue length per channel */
  "queue.status": { input: ({ channelIds?: (string)[] }) | undefined; output: unknown };
  /** Start a recurring series */
  "recurring.create": { input: ({ parts: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[]; targets: ({ channelId: string; parts?: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[] | null; settings?: { [key: string]: unknown } })[]; rule: { freq: "daily" | "weekly" | "monthly" | "interval" | "cron"; cron?: string; weekdays?: (number)[]; monthDay?: number; interval?: number; until?: string; count?: number }; tagIds?: (string)[]; startAt: string }); output: unknown };
  /** List recurring series */
  "recurring.list": { input: undefined; output: ({ id: string; organizationId: string; authorId: string | null; rule: unknown; template: unknown; timezone: string; startAt: string; lastOccurrenceAt: string | null; endedAt: string | null; createdAt: string })[] };
  /** Skip the next occurrence, end a series, or delete it */
  "recurring.remove": { input: ({ id: string }) & ({ scope: "this" | "following" | "all" }); output: unknown };
  /** Change a series' rule and content */
  "recurring.update": { input: ({ id: string }) & ({ parts: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[]; targets: ({ channelId: string; parts?: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[] | null; settings?: { [key: string]: unknown } })[]; rule: { freq: "daily" | "weekly" | "monthly" | "interval" | "cron"; cron?: string; weekdays?: (number)[]; monthDay?: number; interval?: number; until?: string; count?: number }; tagIds?: (string)[]; startAt?: string; scope: "following" | "all" }); output: unknown };
  /** Generate a report now */
  "reports.generate": { input: ({ id: string }) & ({ send?: boolean }); output: unknown };
  /** List client reports */
  "reports.list": { input: undefined; output: ({ id: string; organizationId: string; clientId: string | null; period: string; sections: unknown; branding: unknown; schedule: unknown; recipients: unknown; nextRunAt: string | null; createdBy: string; createdAt: string; range: unknown; compare: unknown; lang: string | null; replyTo: string | null; message: string | null; summary: string | null })[] };
  /** List generated reports, newest first */
  "reports.runs": { input: ({ reportId?: string }) | undefined; output: unknown };
  /** Create a share link for a post, or for a client's posts awaiting approval */
  "reviewLinks.create": { input: ({ postId?: string; clientId?: string; label?: string; email?: string; message?: string; expiresInDays?: number; kind?: "review" | "calendar" | "preview"; periodDays?: number; showDrafts?: boolean; verifyReviewer?: boolean; redirectToLive?: boolean }); output: unknown };
  /** List share links, newest first */
  "reviewLinks.list": { input: undefined; output: unknown };
  /** Revoke a share link */
  "reviewLinks.revoke": { input: ({ id: string }); output: unknown };
  /** List the content each channel set starts a new post with */
  "setTemplates.list": { input: undefined; output: ({ setId: string; organizationId: string; description: string | null; parts: unknown; targets: unknown })[] };
  /** Store or replace the starting content of a channel set */
  "setTemplates.save": { input: ({ setId: string; description?: string | null; parts?: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[] | null; targets?: { [key: string]: { parts?: ({ text: string; mediaIds?: (string)[]; delaySeconds?: number })[] | null; settings?: { [key: string]: unknown } } } }); output: unknown };
  /** List signatures */
  "signatures.list": { input: undefined; output: ({ id: string; organizationId: string; name: string; text: string; autoChannelIds: (string)[] })[] };
  /** Delete a signature */
  "signatures.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a signature */
  "signatures.save": { input: ({ id?: string; name: string; text: string; autoChannelIds?: (string)[] }); output: unknown };
  /** Schedule a post at the next free slot of each of its channels */
  "slots.enqueue": { input: ({ postId: string }) & ({ position?: "top" | "bottom"; tagId?: string; from?: string; to?: string; natural?: boolean }); output: unknown };
  /** List posting slots */
  "slots.list": { input: undefined; output: ({ id: string; organizationId: string; channelId: string; weekday: number; time: string; tagId: string | null })[] };
  /** Preview the next free slots per channel */
  "slots.preview": { input: ({ channelIds?: (string)[]; count?: number }) | undefined; output: unknown };
  /** Replace the posting slots of a channel */
  "slots.set": { input: ({ channelId: string }) & ({ slots: ({ weekday: number; time: string; tagId?: string | null })[] }); output: unknown };
  /** List snippets */
  "snippets.list": { input: ({ kind?: "caption" | "hashtags" | "mentions" | "shortcode" | "template" }) | undefined; output: ({ id: string; clientId: string | null; kind: "caption" | "hashtags" | "mentions" | "shortcode" | "template"; name: string; text: string; tags: (string)[]; createdAt: string })[] };
  /** Delete a snippet */
  "snippets.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a snippet */
  "snippets.save": { input: ({ id?: string; kind: "caption" | "hashtags" | "mentions" | "shortcode" | "template"; name: string; text: string; tags?: (string)[]; clientId?: string | null }); output: { id: string } };
  /** List tags */
  "tags.list": { input: undefined; output: ({ id: string; organizationId: string; name: string; color: string })[] };
  /** Delete a tag */
  "tags.remove": { input: ({ id: string }); output: unknown };
  /** Create or update a tag */
  "tags.save": { input: ({ id?: string; name: string; color: string }); output: unknown };
  /** Give a teammate the same task on up to 100 posts */
  "tasks.assignMany": { input: ({ assigneeId: string; text: string; dueAt?: string; postIds: (string)[] }); output: unknown };
  /** Give a teammate a task on a post */
  "tasks.create": { input: ({ postId: string }) & ({ assigneeId: string; text: string; dueAt?: string }); output: unknown };
  /** List the tasks on a post */
  "tasks.forPost": { input: ({ postId: string }); output: unknown };
  /** Delete a task */
  "tasks.remove": { input: ({ id: string }); output: unknown };
  /** Change a task, or mark it done */
  "tasks.update": { input: ({ id: string }) & ({ text?: string; dueAt?: string | null; assigneeId?: string; done?: boolean }); output: unknown };
  /** The workspace's plan and what it has used of each limit */
  "usage.get": { input: undefined; output: unknown };
  /** Make a watermarked copy of a picture or video */
  "watermarks.apply": { input: ({ id: string }) & ({ watermarkId: string }); output: unknown };
  /** List the saved watermarks */
  "watermarks.list": { input: undefined; output: unknown };
  /** Add a webhook endpoint */
  "webhooks.create": { input: ({ name: string; url: string; events?: (string)[]; channelIds?: (string)[]; clientIds?: (string)[]; headers?: { [key: string]: string }; active?: boolean }); output: unknown };
  /** The delivery log of a webhook endpoint */
  "webhooks.deliveries": { input: ({ id: string; status?: "pending" | "success" | "failed"; limit?: number; cursor?: string }); output: unknown };
  /** Get one webhook endpoint */
  "webhooks.get": { input: ({ id: string }); output: unknown };
  /** List the workspace's webhook endpoints */
  "webhooks.list": { input: undefined; output: unknown };
  /** Send a delivery again */
  "webhooks.redeliver": { input: ({ id: string; deliveryId: string }); output: unknown };
  /** Delete a webhook endpoint */
  "webhooks.remove": { input: ({ id: string }); output: unknown };
  /** Make a new signing secret */
  "webhooks.rotateSecret": { input: ({ id: string }); output: unknown };
  /** Send a test event to a webhook endpoint */
  "webhooks.test": { input: ({ id: string }); output: unknown };
  /** Change a webhook endpoint */
  "webhooks.update": { input: ({ id: string }) & ({ name?: string; events?: (string)[]; active?: boolean; channelIds?: (string)[]; clientIds?: (string)[]; headers?: { [key: string]: string } }); output: unknown };
};

export type OperationId = keyof Operations;
export type Input<K extends OperationId> = Operations[K]["input"];
export type Output<K extends OperationId> = Operations[K]["output"];
export type CallOptions = { signal?: AbortSignal; headers?: Record<string, string> };
export type Call<K extends OperationId> = undefined extends Input<K>
  ? (input?: Input<K>, options?: CallOptions) => Promise<Output<K>>
  : (input: Input<K>, options?: CallOptions) => Promise<Output<K>>;

/** The operations as methods: `client.posts.list({ limit: 20 })`. */
export type Api = {
  advocacy: {
    leaderboard: Call<"advocacy.leaderboard">;
    stories: Call<"advocacy.stories">;
    storySave: Call<"advocacy.storySave">;
  };
  agent: {
    ask: Call<"agent.ask">;
  };
  ai: {
    generation: Call<"ai.generation">;
    image: Call<"ai.image">;
    videoStart: Call<"ai.videoStart">;
    videoStatus: Call<"ai.videoStatus">;
  };
  aiTools: {
    altText: Call<"aiTools.altText">;
    check: Call<"aiTools.check">;
    draft: Call<"aiTools.draft">;
    hashtags: Call<"aiTools.hashtags">;
    rewrite: Call<"aiTools.rewrite">;
    score: Call<"aiTools.score">;
    transcribe: Call<"aiTools.transcribe">;
    translate: Call<"aiTools.translate">;
  };
  analytics: {
    audience: Call<"analytics.audience">;
    bestTime: Call<"analytics.bestTime">;
    breakdowns: Call<"analytics.breakdowns">;
    channel: Call<"analytics.channel">;
    channels: Call<"analytics.channels">;
    export: Call<"analytics.export">;
    lookup: Call<"analytics.lookup">;
    overview: Call<"analytics.overview">;
    syncExternal: Call<"analytics.syncExternal">;
    tags: Call<"analytics.tags">;
    topPosts: Call<"analytics.topPosts">;
  };
  analyticsPrefs: {
    takeaways: Call<"analyticsPrefs.takeaways">;
  };
  approvals: {
    decide: Call<"approvals.decide">;
    decideMany: Call<"approvals.decideMany">;
    list: Call<"approvals.list">;
    requestMany: Call<"approvals.requestMany">;
    submit: Call<"approvals.submit">;
    withdraw: Call<"approvals.withdraw">;
  };
  automations: {
    contacts: Call<"automations.contacts">;
    deletePublished: Call<"automations.deletePublished">;
    editPublished: Call<"automations.editPublished">;
    followUps: Call<"automations.followUps">;
    history: Call<"automations.history">;
    list: Call<"automations.list">;
    numbers: Call<"automations.numbers">;
    postRanking: Call<"automations.postRanking">;
    remove: Call<"automations.remove">;
    runs: Call<"automations.runs">;
    save: Call<"automations.save">;
  };
  bio: {
    list: Call<"bio.list">;
    stats: Call<"bio.stats">;
  };
  broadcasts: {
    export: Call<"broadcasts.export">;
    groups: {
      change: Call<"broadcasts.groups.change">;
      list: Call<"broadcasts.groups.list">;
      members: Call<"broadcasts.groups.members">;
      remove: Call<"broadcasts.groups.remove">;
      save: Call<"broadcasts.groups.save">;
    };
    import: Call<"broadcasts.import">;
    messages: {
      get: Call<"broadcasts.messages.get">;
      list: Call<"broadcasts.messages.list">;
      remove: Call<"broadcasts.messages.remove">;
      restore: Call<"broadcasts.messages.restore">;
      save: Call<"broadcasts.messages.save">;
      versions: Call<"broadcasts.messages.versions">;
    };
    partners: {
      export: Call<"broadcasts.partners.export">;
      import: Call<"broadcasts.partners.import">;
      list: Call<"broadcasts.partners.list">;
      remove: Call<"broadcasts.partners.remove">;
      save: Call<"broadcasts.partners.save">;
      test: Call<"broadcasts.partners.test">;
    };
    posts: {
      deleteAll: Call<"broadcasts.posts.deleteAll">;
      editAll: Call<"broadcasts.posts.editAll">;
      retryFailed: Call<"broadcasts.posts.retryFailed">;
    };
    preview: Call<"broadcasts.preview">;
    sends: {
      list: Call<"broadcasts.sends.list">;
    };
    settings: {
      get: Call<"broadcasts.settings.get">;
      save: Call<"broadcasts.settings.save">;
    };
    webhooks: {
      add: Call<"broadcasts.webhooks.add">;
      list: Call<"broadcasts.webhooks.list">;
      remove: Call<"broadcasts.webhooks.remove">;
      test: Call<"broadcasts.webhooks.test">;
      update: Call<"broadcasts.webhooks.update">;
    };
  };
  bulk: {
    export: Call<"bulk.export">;
    import: Call<"bulk.import">;
    template: Call<"bulk.template">;
  };
  channels: {
    connect: Call<"channels.connect">;
    disable: Call<"channels.disable">;
    enable: Call<"channels.enable">;
    fieldOptions: Call<"channels.fieldOptions">;
    get: Call<"channels.get">;
    impact: Call<"channels.impact">;
    list: Call<"channels.list">;
    providers: Call<"channels.providers">;
    remove: Call<"channels.remove">;
    rename: Call<"channels.rename">;
    setPreferences: Call<"channels.setPreferences">;
    updateCredentials: Call<"channels.updateCredentials">;
  };
  channelSets: {
    list: Call<"channelSets.list">;
    remove: Call<"channelSets.remove">;
    save: Call<"channelSets.save">;
  };
  clients: {
    list: Call<"clients.list">;
  };
  comments: {
    add: Call<"comments.add">;
    edit: Call<"comments.edit">;
    list: Call<"comments.list">;
    remove: Call<"comments.remove">;
    reply: Call<"comments.reply">;
    resolve: Call<"comments.resolve">;
    suggestion: Call<"comments.suggestion">;
  };
  competitors: {
    add: Call<"competitors.add">;
    list: Call<"competitors.list">;
  };
  connections: {
    complete: Call<"connections.complete">;
    inviteLink: {
      create: Call<"connections.inviteLink.create">;
      list: Call<"connections.inviteLink.list">;
      revoke: Call<"connections.inviteLink.revoke">;
    };
    reconnect: Call<"connections.reconnect">;
    start: Call<"connections.start">;
    status: Call<"connections.status">;
  };
  designs: {
    render: Call<"designs.render">;
    renderStatus: Call<"designs.renderStatus">;
    templates: {
      list: Call<"designs.templates.list">;
    };
  };
  embed: {
    tenants: {
      addMember: Call<"embed.tenants.addMember">;
      branding: Call<"embed.tenants.branding">;
      channels: Call<"embed.tenants.channels">;
      connectUrl: Call<"embed.tenants.connectUrl">;
      create: Call<"embed.tenants.create">;
      credits: Call<"embed.tenants.credits">;
      list: Call<"embed.tenants.list">;
      members: Call<"embed.tenants.members">;
      plan: Call<"embed.tenants.plan">;
      remove: Call<"embed.tenants.remove">;
      removeChannel: Call<"embed.tenants.removeChannel">;
      removeMember: Call<"embed.tenants.removeMember">;
      rotateKey: Call<"embed.tenants.rotateKey">;
      setBranding: Call<"embed.tenants.setBranding">;
      setMemberRole: Call<"embed.tenants.setMemberRole">;
      setPlan: Call<"embed.tenants.setPlan">;
    };
  };
  feeds: {
    articles: Call<"feeds.articles">;
    list: Call<"feeds.list">;
    preview: Call<"feeds.preview">;
    remove: Call<"feeds.remove">;
    save: Call<"feeds.save">;
    sync: Call<"feeds.sync">;
  };
  ideas: {
    create: Call<"ideas.create">;
    list: Call<"ideas.list">;
  };
  inbox: {
    answer: Call<"inbox.answer">;
    assign: Call<"inbox.assign">;
    labelMany: Call<"inbox.labelMany">;
    labels: {
      list: Call<"inbox.labels.list">;
    };
    list: Call<"inbox.list">;
    moderate: Call<"inbox.moderate">;
    reply: Call<"inbox.reply">;
    reviews: Call<"inbox.reviews">;
    savedReplies: {
      list: Call<"inbox.savedReplies.list">;
    };
    setState: Call<"inbox.setState">;
    thread: Call<"inbox.thread">;
  };
  inboxIntel: {
    stats: Call<"inboxIntel.stats">;
  };
  info: {
    me: Call<"info.me">;
    postAnalytics: Call<"info.postAnalytics">;
  };
  limits: {
    channel: Call<"limits.channel">;
  };
  links: {
    create: Call<"links.create">;
    list: Call<"links.list">;
    remove: Call<"links.remove">;
    stats: Call<"links.stats">;
  };
  lookup: {
    profile: Call<"lookup.profile">;
  };
  media: {
    get: Call<"media.get">;
    importUrl: Call<"media.importUrl">;
    list: Call<"media.list">;
    remove: Call<"media.remove">;
    update: Call<"media.update">;
  };
  mediaJobs: {
    adjust: Call<"mediaJobs.adjust">;
    clip: Call<"mediaJobs.clip">;
    clips: Call<"mediaJobs.clips">;
    clipsFromUrl: Call<"mediaJobs.clipsFromUrl">;
    editVideo: Call<"mediaJobs.editVideo">;
    job: Call<"mediaJobs.job">;
    setThumbnail: Call<"mediaJobs.setThumbnail">;
    slideshow: Call<"mediaJobs.slideshow">;
    status: Call<"mediaJobs.status">;
  };
  mediaOrganise: {
    files: {
      move: Call<"mediaOrganise.files.move">;
      usedBy: Call<"mediaOrganise.files.usedBy">;
    };
    folders: {
      create: Call<"mediaOrganise.folders.create">;
      list: Call<"mediaOrganise.folders.list">;
      remove: Call<"mediaOrganise.folders.remove">;
      update: Call<"mediaOrganise.folders.update">;
    };
    labels: {
      apply: Call<"mediaOrganise.labels.apply">;
      list: Call<"mediaOrganise.labels.list">;
      remove: Call<"mediaOrganise.labels.remove">;
      save: Call<"mediaOrganise.labels.save">;
    };
  };
  members: {
    list: Call<"members.list">;
  };
  mentions: {
    search: Call<"mentions.search">;
  };
  notifications: {
    clear: Call<"notifications.clear">;
    feed: Call<"notifications.feed">;
    markRead: Call<"notifications.markRead">;
  };
  pause: {
    get: Call<"pause.get">;
    pause: Call<"pause.pause">;
    resume: Call<"pause.resume">;
  };
  postHistory: {
    activity: Call<"postHistory.activity">;
    trash: {
      list: Call<"postHistory.trash.list">;
      purge: Call<"postHistory.trash.purge">;
      restore: Call<"postHistory.trash.restore">;
    };
    versions: {
      list: Call<"postHistory.versions.list">;
      restore: Call<"postHistory.versions.restore">;
    };
  };
  postNotes: {
    get: Call<"postNotes.get">;
    save: Call<"postNotes.save">;
  };
  postRules: {
    get: Call<"postRules.get">;
    setValues: Call<"postRules.setValues">;
  };
  posts: {
    bulk: Call<"posts.bulk">;
    copy: Call<"posts.copy">;
    count: Call<"posts.count">;
    export: Call<"posts.export">;
    get: Call<"posts.get">;
    list: Call<"posts.list">;
    patch: Call<"posts.patch">;
    remove: Call<"posts.remove">;
    reschedule: Call<"posts.reschedule">;
    retry: Call<"posts.retry">;
    save: Call<"posts.save">;
    setRemote: Call<"posts.setRemote">;
    validate: Call<"posts.validate">;
  };
  postStats: {
    get: Call<"postStats.get">;
  };
  postTags: {
    add: Call<"postTags.add">;
  };
  queue: {
    bestTimes: Call<"queue.bestTimes">;
    categories: Call<"queue.categories">;
    duplicate: Call<"queue.duplicate">;
    move: Call<"queue.move">;
    order: Call<"queue.order">;
    pauseCategory: Call<"queue.pauseCategory">;
    recommend: Call<"queue.recommend">;
    setGoal: Call<"queue.setGoal">;
    setZone: Call<"queue.setZone">;
    shuffle: Call<"queue.shuffle">;
    status: Call<"queue.status">;
  };
  recurring: {
    create: Call<"recurring.create">;
    list: Call<"recurring.list">;
    remove: Call<"recurring.remove">;
    update: Call<"recurring.update">;
  };
  reports: {
    generate: Call<"reports.generate">;
    list: Call<"reports.list">;
    runs: Call<"reports.runs">;
  };
  reviewLinks: {
    create: Call<"reviewLinks.create">;
    list: Call<"reviewLinks.list">;
    revoke: Call<"reviewLinks.revoke">;
  };
  setTemplates: {
    list: Call<"setTemplates.list">;
    save: Call<"setTemplates.save">;
  };
  signatures: {
    list: Call<"signatures.list">;
    remove: Call<"signatures.remove">;
    save: Call<"signatures.save">;
  };
  slots: {
    enqueue: Call<"slots.enqueue">;
    list: Call<"slots.list">;
    preview: Call<"slots.preview">;
    set: Call<"slots.set">;
  };
  snippets: {
    list: Call<"snippets.list">;
    remove: Call<"snippets.remove">;
    save: Call<"snippets.save">;
  };
  tags: {
    list: Call<"tags.list">;
    remove: Call<"tags.remove">;
    save: Call<"tags.save">;
  };
  tasks: {
    assignMany: Call<"tasks.assignMany">;
    create: Call<"tasks.create">;
    forPost: Call<"tasks.forPost">;
    remove: Call<"tasks.remove">;
    update: Call<"tasks.update">;
  };
  usage: {
    get: Call<"usage.get">;
  };
  watermarks: {
    apply: Call<"watermarks.apply">;
    list: Call<"watermarks.list">;
  };
  webhooks: {
    create: Call<"webhooks.create">;
    deliveries: Call<"webhooks.deliveries">;
    get: Call<"webhooks.get">;
    list: Call<"webhooks.list">;
    redeliver: Call<"webhooks.redeliver">;
    remove: Call<"webhooks.remove">;
    rotateSecret: Call<"webhooks.rotateSecret">;
    test: Call<"webhooks.test">;
    update: Call<"webhooks.update">;
  };
};
