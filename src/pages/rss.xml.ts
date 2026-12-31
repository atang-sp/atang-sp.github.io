import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const releases = (await getCollection('releases', ({ data }) => !data.draft))
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  return rss({
    title: '窈歌 AI · 产品更新日志',
    description: '窈歌 AI 大版本发布专题与面向创作者的重要更新记录。',
    site: context.site ?? 'https://atang-sp.github.io',
    items: releases.map((post) => ({
      title: `[${post.data.versionRange}] ${post.data.title}`,
      pubDate: post.data.date,
      description: post.data.summary,
      link: `/releases/${post.id}/`,
    })),
    customData: '<language>zh-CN</language>',
  });
}
