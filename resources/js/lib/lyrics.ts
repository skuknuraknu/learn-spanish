export type LyricPrompt = {
    before: string;
    answer: string;
    after: string;
};

export type LyricPair = { spanish: string; english: string };

export function parseBilingualLyrics(text: string, hasTranslatedTitle = false) {
    const lines = text.trim().split(/\r\n?|\n/);
    const translatedTitle = hasTranslatedTitle ? lines.shift()?.trim() : undefined;
    if (hasTranslatedTitle) lines.shift();

    const stanzas = lines.join('\n').split(/\n(?:[^\S\n]*\n){2,}/).flatMap((stanza) => {
        const verses = stanza.split('\n').map((line) => line.trim()).filter(Boolean);
        if (verses.length % 2 !== 0) throw new Error('Incomplete lyric pair');

        const pairs: LyricPair[] = [];
        for (let index = 0; index < verses.length; index += 2) {
            pairs.push({ spanish: verses[index], english: verses[index + 1] });
        }

        return pairs.length ? [pairs] : [];
    });

    if (stanzas.length === 0) throw new Error('Empty lyrics');

    return { translatedTitle, stanzas };
}

export function createLyricPrompts(lyrics: string): LyricPrompt[] {
    return lyrics.split(/\r\n?|\n/).flatMap((rawLine) => {
        const line = rawLine.trim();
        if (line.startsWith('[') && line.endsWith(']')) return [];

        const words = [...line.matchAll(/\p{L}[\p{L}\p{M}]*(?:['’\-]\p{L}[\p{L}\p{M}]*)*/gu)];
        const longestWord = words.sort((first, second) => second[0].length - first[0].length)[0];
        if (!longestWord) return [];

        const [answer] = longestWord;
        const start = longestWord.index;

        return [{ before: line.slice(0, start), answer, after: line.slice(start + answer.length) }];
    });
}

export function normalizeLyricAnswer(answer: string): string {
    return answer.trim().normalize('NFC').toLocaleLowerCase('en').replace(/’/g, "'");
}
