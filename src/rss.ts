import { XMLParser } from "fast-xml-parser";

export type RSSItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string;
};

export type RSSFeed = {
  channel: {
    title: string;
    link: string;
    description: string;
    item: RSSItem[];
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(obj: Record<string, unknown>, key: string): string | null {
  const value = obj[key];
  return typeof value === "string" ? value : null;
}

export async function fetchFeed(feedURL: string): Promise<RSSFeed> {
  const res = await fetch(feedURL, {
    headers: {
      "User-Agent": "gator",
    },
  });

  if (!res.ok) {
    throw new Error(`failed to fetch feed: ${res.status} ${res.statusText}`);
  }

  const xml = await res.text();

  const parser = new XMLParser();
  const parsed = parser.parse(xml);

  if (!isRecord(parsed)) {
    throw new Error("invalid RSS feed: parsed result is not an object");
  }

  // Most RSS feeds parse as parsed.rss.channel, but this makes it a bit more robust.
  const rssRoot = isRecord(parsed.rss) ? parsed.rss : parsed;

  if (!isRecord(rssRoot.channel)) {
    throw new Error("invalid RSS feed: missing channel");
  }

  const channelObj = rssRoot.channel;

  const title = getString(channelObj, "title");
  const link = getString(channelObj, "link");
  const description = getString(channelObj, "description");

  if (!title || !link || !description) {
    throw new Error("invalid RSS feed: missing channel metadata");
  }

  let rawItems: unknown[] = [];

  if ("item" in channelObj) {
    const itemField = channelObj.item;

    if (Array.isArray(itemField)) {
      rawItems = itemField;
    } else if (isRecord(itemField)) {
      rawItems = [itemField];
    }
  }

  const items: RSSItem[] = [];

  for (const rawItem of rawItems) {
    if (!isRecord(rawItem)) continue;

    const itemTitle = getString(rawItem, "title");
    const itemLink = getString(rawItem, "link");
    const itemDescription = getString(rawItem, "description");
    const itemPubDate = getString(rawItem, "pubDate");

    // Skip invalid/malformed items
    if (!itemTitle || !itemLink || !itemDescription || !itemPubDate) {
      continue;
    }

    items.push({
      title: itemTitle,
      link: itemLink,
      description: itemDescription,
      pubDate: itemPubDate,
    });
  }

  return {
    channel: {
      title,
      link,
      description,
      item: items,
    },
  };
}
