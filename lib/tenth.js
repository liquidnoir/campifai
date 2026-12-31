// Landingssiden for symfonien "The Tenth": tekster og uddrag.
// Tider er sekunder i musikken. start/end er satsen, clip er dér, hvor uddraget begynder.
export const TENTH_SECONDS = 1271
// Versionen af værket, der er til salg. A1.1/A2 er senere udgaver af samme partitur; B er et andet partitur.
export const TENTH_VERSION = 'version A1'
// Udgivelsen hedder "The Tenth ..." i databasen; på dansk hedder den "Den Tiende ..."
export const localTitle = (title, lang) => (lang === 'da' ? String(title || '').replace(/^The Tenth\b/, 'Den Tiende') : title)

export const MOVEMENTS = [
  { n: 'I', start: 0, end: 469, clip: 73.8, file: '/the-tenth/1.mp4' },
  { n: 'II', start: 469, end: 703, clip: 469.1, file: '/the-tenth/2.mp4' },
  { n: 'III', start: 703, end: 881, clip: 763.4, file: '/the-tenth/3.mp4' },
  { n: 'IV', start: 881, end: 1010, clip: 962.1, file: '/the-tenth/4.mp4' },
  { n: 'V', start: 1010, end: TENTH_SECONDS, clip: 1010.3, file: '/the-tenth/5.mp4' },
]

export const TENTH_TEXT = {
  en: {
    title: 'The Tenth',
    sub: "A symphony in E-flat major, grown from the sketches Beethoven left behind",
    listen: 'Play an excerpt',
    pause: 'Pause',
    buy: 'Buy music and score',
    filmLabel: 'Score film: the notes light up as they are played',
    mapLabel: 'The whole symphony, bar by bar',
    mapKey: "Red marks Beethoven's notes",
    mapHint: 'Choose a movement to hear an excerpt',
    play: (name) => `Play an excerpt from ${name}`,
    names: ['Andante – Allegro', 'Scherzo', 'Andante con moto', 'Fugue in B-flat', 'Finale'],
    lines: [
      'Winds alone, then a storm in C minor.',
      'A whisper that keeps breaking out. The trombones sing in the second trio.',
      'The quiet centre, built on a sketch marked "third piece".',
      "The brass lay the opening theme over the fugue, twice as slow.",
      'A minuet that remembers the beginning, and answers it.',
    ],
    storyHead: "Beethoven never wrote a tenth symphony",
    story: [
      'He left short ideas for one, mostly from 1822 to 1825: a gentle Andante, a stormy Allegro, a scherzo, the start of a fugue and a minuet-like finale.',
      'This is a complete symphony that grows out of them. Claude, an AI, composed the missing music, orchestrated it and wrote the score. Tuliphead directed. In the score, every note that comes from Beethoven is red, so you can always see who wrote what. It is about one note in six.',
    ],
    buyHead: 'Music and score in one download',
    includes: ['The complete symphony: five movements, 21 minutes', 'The full orchestral score as a PDF: 39 pages, with Beethoven\'s notes in red'],
    priceFrom: (min, suggested) => `Pay what you want from €${min}. Suggested price €${suggested}.`,
    delivery: 'You can download as soon as you have paid. Ordinary files, no copy protection.',
    seller: (who) => `Sold by ${who}, through Link by Stripe. The price includes any tax.`,
    terms: 'Terms and right of withdrawal',
    needAccount: 'You need a free account, so you can always find your purchase again.',
    signup: 'Create account and buy',
    login: 'Log in',
    soon: 'Not on sale yet. The music and the score go on sale here soon. Until then, you can play the excerpts above.',
    owned: 'The symphony is yours',
    credits: [
      ['Sketches', 'Ludwig van Beethoven (1770–1827)'],
      ['Composition, orchestration and score', 'Claude Opus 5.6'],
      ['Musical direction', 'Tuliphead'],
      ['Orchestral sound', 'Miroslav Philharmonik 2, a sampled orchestra. No live players.'],
    ],
    creditsHead: 'Credits',
    coverAlt: 'Cover: the opening of the score with red notes, and the title The Tenth',
    videoError: 'The excerpt could not be played. Try again.',
  },
  da: {
    title: 'Den Tiende',
    sub: 'En symfoni i Es-dur, vokset ud af de skitser, Beethoven efterlod',
    listen: 'Hør et uddrag',
    pause: 'Pause',
    buy: 'Køb musik og partitur',
    filmLabel: 'Partiturfilm: noderne lyser op, når de spilles',
    mapLabel: 'Hele symfonien, takt for takt',
    mapKey: 'Rødt er Beethovens noder',
    mapHint: 'Vælg en sats, og hør et uddrag',
    play: (name) => `Hør et uddrag af ${name}`,
    names: ['Andante – Allegro', 'Scherzo', 'Andante con moto', 'Fuga i B-dur', 'Finale'],
    lines: [
      'Blæserne alene, og så et uvejr i c-mol.',
      'En hvisken, der bliver ved med at bryde ud. Basunerne synger i den anden trio.',
      'Det stille midtpunkt, bygget på en skitse mærket "tredje stykke".',
      'Messinget lægger åbningstemaet hen over fugaen, dobbelt så langsomt.',
      'En menuet, der husker begyndelsen og svarer den.',
    ],
    storyHead: 'Beethoven skrev aldrig en tiende symfoni',
    story: [
      'Han efterlod korte idéer til en, de fleste fra 1822 til 1825: en blid Andante, en stormende Allegro, en scherzo, begyndelsen til en fuga og en menuetagtig finale.',
      'Dette er en hel symfoni, der vokser ud af dem. Claude, en AI, har komponeret den manglende musik, orkestreret den og skrevet partituret. Tuliphead har haft den musikalske ledelse. I partituret er alle Beethovens noder røde, så du altid kan se, hvem der har skrevet hvad. Det er cirka hver sjette node.',
    ],
    buyHead: 'Musik og partitur i én download',
    includes: ['Hele symfonien: fem satser, 21 minutter', 'Hele orkesterpartituret som PDF: 39 sider med Beethovens noder i rødt'],
    priceFrom: (min, suggested) => `Betal, hvad du vil, fra ${min} euro. Foreslået pris: ${suggested} euro.`,
    delivery: 'Du kan downloade, så snart du har betalt. Almindelige filer uden kopispærring.',
    seller: (who) => `Sælges af ${who} gennem Link fra Stripe. Prisen er inklusive eventuel moms.`,
    terms: 'Vilkår og fortrydelsesret',
    needAccount: 'Du skal bruge en gratis konto, så du altid kan finde dit køb igen.',
    signup: 'Opret konto og køb',
    login: 'Log ind',
    soon: 'Ikke til salg endnu. Musikken og partituret kommer snart til salg her. Indtil da kan du høre uddragene ovenfor.',
    owned: 'Symfonien er din',
    credits: [
      ['Skitser', 'Ludwig van Beethoven (1770–1827)'],
      ['Komposition, orkestrering og partitur', 'Claude Opus 5.6'],
      ['Musikalsk ledelse', 'Tuliphead'],
      ['Orkesterklang', 'Miroslav Philharmonik 2, et samplet orkester. Ingen levende musikere.'],
    ],
    creditsHead: 'Medvirkende',
    coverAlt: 'Cover: partiturets åbning med røde noder og titlen The Tenth',
    videoError: 'Uddraget kunne ikke afspilles. Prøv igen.',
  },
}
