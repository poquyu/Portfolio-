export interface ReadingTime {
  minutes: number;
  words: number;
  label: string;
}

const WORDS_PER_MINUTE = 200;
const SECONDS_PER_IMAGE = 12;

export function estimateReadingTime(markdownBody?: string): ReadingTime | null {
  if (!markdownBody) return null;

  const withoutComments = markdownBody.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!withoutComments) return null;

  const markdownImages = withoutComments.match(/!\[[^\]]*\]\([^)]+\)/g)?.length ?? 0;
  const htmlImages = withoutComments.match(/<img\b[^>]*>/gi)?.length ?? 0;
  const imageCount = markdownImages + htmlImages;

  const plainText = withoutComments
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[^\n]*\n?/, '').replace(/```$/, ''))
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' formula ')
    .replace(/\$[^$\n]+\$/g, ' formula ')
    .replace(/^\|?[\s:-]+\|[\s|:-]*$/gm, ' ')
    .replace(/[#>*_`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!plainText && imageCount === 0) return null;

  const words = plainText ? plainText.split(' ').filter(Boolean).length : 0;
  const totalMinutes = words / WORDS_PER_MINUTE + (imageCount * SECONDS_PER_IMAGE) / 60;
  const minutes = Math.max(1, Math.round(totalMinutes));

  return {
    minutes,
    words,
    label: `${minutes} min read`,
  };
}
