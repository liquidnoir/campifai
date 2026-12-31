// Claudehovens egne vilkår og privatlivspolitik (ét værk til salg, ingen publishere).
export const CLAUDEHOVEN_DOCS = {
  terms: {
    da: {
      title: 'Vilkår for Claudehoven',
      intro: 'Disse vilkår gælder, når du bruger {name}, opretter en konto eller køber musikken.',
      sections: [
        {
          id: 'who',
          heading: '1. Hvem står bag',
          blocks: [
            '{name} drives af {operatorBlock}. Du kan kontakte os på {email} eller via siden Kontakt.',
          ],
        },
        {
          id: 'what',
          heading: '2. Hvad Claudehoven er',
          blocks: [
            '{name} udgiver The Tenth, en symfoni i Es-dur efter Beethovens skitser. Komposition, orkestrering og partitur er lavet af Claude (en kunstig intelligens) med Tuliphead som musikalsk leder. Orkesterklangen er samplet; der medvirker ingen levende musikere.',
            'Uddragene på siden kan høres gratis og uden konto.',
          ],
        },
        {
          id: 'account',
          heading: '3. Konto og alder',
          blocks: [
            {
              list: [
                'Du skal have en konto for at købe. Du skal være mindst 13 år, og er du under 18, skal en forælder eller værge have givet tilladelse til dit køb.',
                'Oplys korrekte oplysninger, og hold din adgangskode hemmelig.',
                'Du kan til enhver tid slette din konto under Min konto. Hent dine filer først.',
              ],
            },
          ],
        },
        {
          id: 'purchases',
          heading: '4. Køb og download',
          blocks: [
            {
              list: [
                'Du køber en pakke med musikken og partituret som PDF. Du får også en ordrebekræftelse. Hvilke lydformater du får, står ved varen.',
                'Prisen står ved udgivelsen. Er der angivet et interval, vælger du selv prisen inden for det. Priser er i euro (EUR). Står der "plus moms", lægges moms eller salgsskat for dit land oveni, og den samlede pris vises, før du betaler. Ellers er den med i prisen. Vi lægger ingen gebyrer til.',
                'Vi sælger gennem Link, som er en del af Stripe. Link står for betalingen, momsen, kvitteringen og hjælp til betalingen. På kvitteringen står der "Sold through Link", og på kontoudtoget begynder teksten med LINK.COM. Links egne vilkår (link.com/terms) gælder også. Vi har ansvaret for musikken og partituret, og vi modtager ikke dine kortoplysninger.',
                'Vi sælger kun til lande, hvor Stripe afregner momsen.',
                'Aftalen er indgået, når betalingen er gennemført. Du kan hente filerne straks efter og igen fra din konto, så længe udgivelsen findes på siden. Filerne er uden kopispærring.',
              ],
            },
          ],
        },
        {
          id: 'withdrawal',
          heading: '5. Fortrydelsesret',
          blocks: [
            'Som forbruger har du normalt 14 dages fortrydelsesret ved køb på nettet. For digitale downloads bortfalder den, når du på forhånd udtrykkeligt har samtykket til levering med det samme, har anerkendt, at du dermed mister fortrydelsesretten, og vi har bekræftet det over for dig (forbrugeraftaleloven § 18, stk. 2, nr. 13).',
            'Det gør du ved selv at sætte et flueben, før du betaler. Uden fluebenet kan du ikke betale. Bekræftelsen får du sammen med din download.',
            'Link giver alligevel mere end loven: Er du forbruger i EU eller Storbritannien, kan du returnere købet i 14 dage, fra du fik adgang. Kontakt Link på support.link.com, og skriv "cooling off period" som begrundelse. Uden for EU og Storbritannien afgør Link efter sine egne vilkår. Du kan altid også skrive til os på {email}.',
            'Er betingelserne ovenfor ikke opfyldt, har du 14 dages fortrydelsesret fra den dag, aftalen blev indgået. Skriv til {email} inden fristen med dit navn, hvad du har købt, og hvornår. Du får hele beløbet tilbage senest 14 dage efter med samme betalingsmiddel.',
          ],
        },
        {
          id: 'defects',
          heading: '6. Fejl ved det, du har købt',
          blocks: [
            'Kan filerne ikke hentes eller åbnes, eller svarer de ikke til beskrivelsen, så skriv til {email}. Vi retter det inden rimelig tid og uden udgift for dig. Sker det ikke, kan du efter købelovens regler få afslag i prisen eller pengene tilbage. Du kan gøre en fejl gældende i to år fra leveringen.',
          ],
        },
        {
          id: 'use',
          heading: '7. Hvad du må med musik og partitur',
          blocks: [
            {
              list: [
                'Du må lytte, tage sikkerhedskopier og printe partituret til dig selv, til personlig og ikke-kommerciel brug.',
                'Du må ikke videresælge, udlåne, dele offentligt eller på anden måde give filerne videre.',
                'Vil du opføre, indspille eller udgive værket, så skriv til os.',
              ],
            },
          ],
        },
        {
          id: 'reports',
          heading: '8. Rettigheder og indsigelser',
          blocks: [
            'Mener du, at noget på siden krænker dine rettigheder, så brug siden Kontakt. Vi behandler henvendelsen hurtigt.',
          ],
        },
        {
          id: 'liability',
          heading: '9. Drift og ansvar',
          blocks: [
            'Vi kan ikke garantere, at siden altid er tilgængelig. Vi er ikke ansvarlige for indirekte tab, medmindre vi har handlet groft uagtsomt eller med vilje. Det begrænser ikke dine rettigheder som forbruger.',
          ],
        },
        {
          id: 'changes',
          heading: '10. Ændringer',
          blocks: [
            'Vi kan ændre vilkårene og varsler væsentlige ændringer på siden eller på e-mail. For et køb gælder de vilkår, der gjaldt, da du købte.',
          ],
        },
        {
          id: 'law',
          heading: '11. Lovvalg og klager',
          blocks: [
            'Vilkårene er underlagt dansk ret. Er du forbruger i et andet EU-land, beholder du rettighederne i dit hjemland.',
            'Er du utilfreds med et køb, så skriv først til {email}. Finder vi ikke en løsning, kan du klage til Center for Klageløsning, Nævnenes Hus, Toldboden 2, 8800 Viborg, via naevneneshus.dk, hvis betingelserne er opfyldt. Bor du i et andet EU-land, kan det europæiske forbrugercenter i dit land hjælpe.',
          ],
        },
      ],
    },
    en: {
      title: 'Claudehoven terms',
      intro: 'These terms apply when you use {name}, create an account or buy the music.',
      sections: [
        {
          id: 'who',
          heading: '1. Who is behind the site',
          blocks: [
            '{name} is operated by {operatorBlock}. You can contact us at {email} or via the Contact page.',
          ],
        },
        {
          id: 'what',
          heading: '2. What Claudehoven is',
          blocks: [
            '{name} publishes The Tenth, a symphony in E-flat major after Beethoven\'s sketches. Composition, orchestration and score are by Claude (an artificial intelligence), with Tuliphead as musical director. The orchestral sound is sampled; no live players take part.',
            'The excerpts on the site can be heard free and without an account.',
          ],
        },
        {
          id: 'account',
          heading: '3. Account and age',
          blocks: [
            {
              list: [
                'You need an account to buy. You must be at least 13, and if you are under 18 a parent or guardian must have given permission for your purchase.',
                'Give correct information and keep your password secret.',
                'You can delete your account at any time under My account. Download your files first.',
              ],
            },
          ],
        },
        {
          id: 'purchases',
          heading: '4. Purchase and download',
          blocks: [
            {
              list: [
                'You buy a package with the music and the score as a PDF. You also get an order confirmation. The audio formats you get are stated with the item.',
                'The price is shown with the release. Where a range is shown, you choose the price within it. Prices are in euros (EUR). Where a price says "plus VAT", VAT or sales tax for your country is added, and the total is shown before you pay. Otherwise it is included. We add no fees.',
                'We sell through Link, which is part of Stripe. Link handles the payment, the tax, the receipt and help with the payment. The receipt says "Sold through Link", and the text on your bank statement begins with LINK.COM. Link\'s own terms (link.com/terms) also apply. We are responsible for the music and the score, and we do not receive your card details.',
                'We only sell to countries where Stripe settles the tax.',
                'The agreement is made when payment is completed. You can download the files immediately afterwards, and again from your account for as long as the release is on the site. The files have no copy protection.',
              ],
            },
          ],
        },
        {
          id: 'withdrawal',
          heading: '5. Right of withdrawal',
          blocks: [
            'As a consumer you normally have a 14-day right of withdrawal when buying online. For digital downloads it lapses when you have given express prior consent to immediate delivery, have acknowledged that you thereby lose the right, and we have confirmed this to you (section 18(2)(13) of the Danish Consumer Contracts Act).',
            'You do this by ticking a box yourself before you pay. You cannot pay without it. You receive the confirmation with your download.',
            'Link still gives you more than the law requires: if you are a consumer in the EU or the UK, you can return the purchase within 14 days of getting access. Contact Link at support.link.com and give "cooling off period" as the reason. Outside the EU and the UK, Link decides under its own terms. You can also always write to us at {email}.',
            'If the conditions above are not met, you have a 14-day right of withdrawal from the day the agreement was made. Write to {email} before the deadline with your name, what you bought and when. You get the full amount back within 14 days, using the same payment method.',
          ],
        },
        {
          id: 'defects',
          heading: '6. Faults in what you bought',
          blocks: [
            'If the files cannot be downloaded or opened, or do not match the description, write to {email}. We will put it right within a reasonable time at no cost to you. If we do not, you can under the Danish Sale of Goods Act get a price reduction or your money back. You can rely on a fault for two years from delivery.',
          ],
        },
        {
          id: 'use',
          heading: '7. What you may do with the music and score',
          blocks: [
            {
              list: [
                'You may listen, make backup copies and print the score for yourself, for personal and non-commercial use.',
                'You may not resell, lend, publicly share or otherwise pass on the files.',
                'If you want to perform, record or publish the work, write to us.',
              ],
            },
          ],
        },
        {
          id: 'reports',
          heading: '8. Rights and objections',
          blocks: [
            'If you believe something on the site infringes your rights, use the Contact page. We deal with it promptly.',
          ],
        },
        {
          id: 'liability',
          heading: '9. Operation and liability',
          blocks: [
            'We cannot guarantee that the site is always available. We are not liable for indirect losses unless we have acted with gross negligence or intent. This does not limit your rights as a consumer.',
          ],
        },
        {
          id: 'changes',
          heading: '10. Changes',
          blocks: [
            'We may change the terms and give notice of significant changes on the site or by email. A purchase is governed by the terms that applied when you bought.',
          ],
        },
        {
          id: 'law',
          heading: '11. Governing law and complaints',
          blocks: [
            'The terms are governed by Danish law. If you are a consumer in another EU country, you keep the rights of your home country.',
            'If you are unhappy with a purchase, write to {email} first. If we do not find a solution, you can complain to Center for Klageløsning, Nævnenes Hus, Toldboden 2, 8800 Viborg, Denmark, via naevneneshus.dk, if the conditions are met. If you live in another EU country, the European Consumer Centre there can help.',
          ],
        },
      ],
    },
  },
  privacy: {
    da: {
      title: 'Privatlivspolitik',
      intro: 'Her kan du læse, hvordan {name} behandler dine personoplysninger.',
      sections: [
        {
          id: 'controller',
          heading: '1. Dataansvarlig',
          blocks: [
            'Dataansvarlig er {operatorBlock}. Du kan kontakte os på {email}.',
          ],
        },
        {
          id: 'data',
          heading: '2. Hvilke oplysninger vi behandler, og hvorfor',
          blocks: [
            {
              list: [
                'Konto: e-mailadresse, adgangskode (gemmes krypteret hos vores loginleverandør), visningsnavn, en evt. kort tekst om dig og din rolle. Grundlag: aftalen med dig (GDPR art. 6, stk. 1, litra b).',
                'Køb: hvad du har købt, tidspunkt, beløb, betalings-id fra Stripe og tidspunktet for dit samtykke til øjeblikkelig levering. Grundlag: aftalen med dig og bogføringsloven (litra b og c).',
                'Brug: hvilke uddrag og numre der afspilles, hvilke downloads du foretager. Grundlag: vores legitime interesse i at drive siden og forebygge misbrug (litra f).',
                'Tekniske data: IP-adresse og logs hos vores hostingleverandører. Grundlag: legitim interesse (litra f).',
                'Henvendelser: det, du skriver til os. Grundlag: legitim interesse eller aftalen med dig.',
              ],
            },
          ],
        },
        {
          id: 'recipients',
          heading: '3. Hvem modtager oplysningerne',
          blocks: [
            {
              list: [
                'Supabase (database og login). Data ligger i EU (Frankfurt).',
                'Cloudflare (lagring og levering af musik og partitur).',
                'Vercel (hosting).',
                'Stripe, herunder Link (betaling, moms, kvitteringer og betalingshjælp). Stripe er selvstændigt ansvarlig for det, du oplyser ved betaling.',
                'Vores leverandør af e-mailudsendelse og Google (Gmail), når du skriver til os.',
                'Vi sælger ikke dine oplysninger og bruger ingen reklame- eller sporingstjenester.',
              ],
            },
          ],
        },
        {
          id: 'transfers',
          heading: '4. Lande uden for EU/EØS',
          blocks: [
            'Nogle leverandører kan behandle oplysninger uden for EU/EØS, herunder i USA. Det sker på grundlag af EU-Kommissionens standardkontraktbestemmelser eller EU–US Data Privacy Framework.',
          ],
        },
        {
          id: 'retention',
          heading: '5. Hvor længe vi gemmer',
          blocks: [
            'Kontooplysninger gemmes, så længe du har en konto. Sletter du den, slettes de, og koblingen til dine køb og downloads fjernes. Betalingsposten gemmes uden kobling til dig, så længe bogføringsloven kræver det (som udgangspunkt 5 år efter regnskabsårets udgang).',
          ],
        },
        {
          id: 'rights',
          heading: '6. Dine rettigheder',
          blocks: [
            'Du har ret til indsigt, rettelse, sletning, begrænsning, indsigelse og til at få dine oplysninger udleveret. Skriv til {email}. Du kan klage til Datatilsynet (datatilsynet.dk).',
          ],
        },
        {
          id: 'cookies',
          heading: '7. Cookies',
          blocks: [
            'Læs mere på siden Cookies.',
          ],
        },
        {
          id: 'children',
          heading: '8. Børn',
          blocks: [
            'Siden er ikke til børn under 13 år.',
          ],
        },
        {
          id: 'security',
          heading: '9. Sikkerhed',
          blocks: [
            'Vi bruger krypteret forbindelse og adgangskontrol. Ved brud på persondatasikkerheden underretter vi dig og Datatilsynet, når loven kræver det.',
          ],
        },
      ],
    },
    en: {
      title: 'Privacy policy',
      intro: 'This explains how {name} processes your personal data.',
      sections: [
        {
          id: 'controller',
          heading: '1. Data controller',
          blocks: [
            'The data controller is {operatorBlock}. You can contact us at {email}.',
          ],
        },
        {
          id: 'data',
          heading: '2. What we process, and why',
          blocks: [
            {
              list: [
                'Account: email address, password (stored encrypted by our login provider), display name, an optional short text about you and your role. Basis: our agreement with you (GDPR art. 6(1)(b)).',
                'Purchases: what you bought, time, amount, a payment id from Stripe and the time of your consent to immediate delivery. Basis: our agreement and the Danish Bookkeeping Act (points b and c).',
                'Use: which excerpts and tracks are played, which downloads you make. Basis: our legitimate interest in running the site and preventing misuse (point f).',
                'Technical data: IP address and logs at our hosting providers. Basis: legitimate interest (point f).',
                'Enquiries: what you write to us. Basis: legitimate interest or our agreement with you.',
              ],
            },
          ],
        },
        {
          id: 'recipients',
          heading: '3. Who receives the data',
          blocks: [
            {
              list: [
                'Supabase (database and login). Data is stored in the EU (Frankfurt).',
                'Cloudflare (storage and delivery of music and score).',
                'Vercel (hosting).',
                'Stripe, including Link (payment, tax, receipts and payment help). Stripe is independently responsible for what you provide when paying.',
                'Our email provider, and Google (Gmail) when you write to us.',
                'We do not sell your data and use no advertising or tracking services.',
              ],
            },
          ],
        },
        {
          id: 'transfers',
          heading: '4. Outside the EU/EEA',
          blocks: [
            'Some providers may process data outside the EU/EEA, including in the United States, based on the European Commission\'s standard contractual clauses or the EU–US Data Privacy Framework.',
          ],
        },
        {
          id: 'retention',
          heading: '5. How long we keep data',
          blocks: [
            'Account data is kept while you have an account. If you delete it, the data is deleted and the link to your purchases and downloads is removed. The payment record is kept without a link to you for as long as the Bookkeeping Act requires (as a rule 5 years after the financial year).',
          ],
        },
        {
          id: 'rights',
          heading: '6. Your rights',
          blocks: [
            'You have the right to access, rectification, erasure, restriction, objection and to receive your data. Write to {email}. You can complain to the Danish Data Protection Agency (datatilsynet.dk).',
          ],
        },
        {
          id: 'cookies',
          heading: '7. Cookies',
          blocks: [
            'Read more on the Cookies page.',
          ],
        },
        {
          id: 'children',
          heading: '8. Children',
          blocks: [
            'The site is not for children under 13.',
          ],
        },
        {
          id: 'security',
          heading: '9. Security',
          blocks: [
            'We use an encrypted connection and access control. In the event of a personal data breach we notify you and the Data Protection Agency when the law requires it.',
          ],
        },
      ],
    },
  },
}
