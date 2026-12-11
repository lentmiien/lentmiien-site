# Publishing site news

The public feed at `/news` lists 20 articles per page, newest first. Each article has a permanent address based on its slug. Site navigation includes News under Content & learning. Readers can pause the narration, seek, or press Play when their browser blocks autoplay.

Copy `content/news/emberwake-frontiers.json` for a new article. Choose a unique lowercase slug with hyphens. Supply a title, section, summary, ISO publication timestamp with timezone, and an ordered array of plain text paragraphs. Put the cover and a smaller thumbnail in `public/news-media/` and give their filenames in `image` and `thumbnail`. Add descriptive `imageAlt` text. Use WebP, JPEG or PNG. To include narration, set `audio` to an MP3 filename in the same directory. Omit that field for a text-only reading experience.

Deploy the media with the app and run the following from the repository root using the intended database configuration.

```sh
node scripts/publish-news.js content/news/your-story.json
```

The importer validates fields and checks the media before inserting the item into MongoDB's `news_items` collection. The slug is the primary key. Repeating an import preserves the stored article. Future-dated records become readable at their publication time. The app installs the bundled Emberwake story when its database becomes ready.

Both feed routes are fully public, read-only and display escaped text. Only operators with database access can publish. Media files are public immediately when deployed, including media for scheduled articles. The HTML uses private, no-store caching because the shared navigation can contain account details.
