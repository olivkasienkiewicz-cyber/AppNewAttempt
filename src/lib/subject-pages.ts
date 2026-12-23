import type { Locale } from '@/lib/translations';
import { SUBJECT_BASE } from '@/lib/site-routes';
import {
  RATE_IB_PLN, RATE_SAT_PREPARATION_PLN, RATE_UNIVERSITY_APPLICATION_SUPPORT_PLN,
} from '@/lib/subjects';
import { WORK_CHECK_CONFIG } from '@/lib/work-check';

// Landing pages for one subject each, e.g. /korepetycje/matematyka-ib and
// /en/korepetycje/matematyka-ib. To add a page, add an entry here: links,
// sitemap and metadata pick it up automatically.
type Copy = {
  label: string;        // short name for links
  title: string;        // Google title
  description: string;  // Google description
  h1: string;
  intro: string;
  sections: { heading: string; items: string[] }[];
  faq: { q: string; a: string }[];
};

export type SubjectPage = {
  slug: string;
  price: number;
  priceFrom?: boolean;
  // Written work checks are priced per piece instead of per hour.
  perPiece?: boolean;
  ctaPath: 'login' | '/written-work-check';
  // Matches the free-text subject line of public tutor profiles.
  tutorPattern: RegExp | null;
  copy: Record<Locale, Copy>;
};

const ONLINE_FAQ: Record<Locale, { q: string; a: string }> = {
  pl: {
    q: 'Czy zajęcia są online?',
    a: 'Tak. Zajęcia odbywają się online, jeden na jeden. Po potwierdzeniu płatności link do spotkania dostajesz mailem.',
  },
  en: {
    q: 'Are classes online?',
    a: 'Yes. Classes are online and one-to-one. Once your payment is confirmed, you get the meeting link by email.',
  },
};

function priceFaq(price: number): Record<Locale, { q: string; a: string }> {
  return {
    pl: { q: 'Ile kosztują zajęcia?', a: `${price} zł za godzinę. Cena jest taka sama u każdego korepetytora.` },
    en: { q: 'How much does a class cost?', a: `${price} PLN per hour. The price is the same with every tutor.` },
  };
}
const ibPrice = priceFaq(RATE_IB_PLN);

export const SUBJECT_PAGES: SubjectPage[] = [
  {
    slug: 'matematyka-ib',
    price: RATE_IB_PLN,
    ctaPath: 'login',
    tutorPattern: /\bMaths?\b/i,
    copy: {
      pl: {
        label: 'Matematyka IB (AA i AI)',
        title: 'Korepetycje z matematyki IB – AA i AI, HL i SL | Studilly',
        description: 'Korepetycje online z matematyki IB: Analysis and Approaches oraz Applications and Interpretation, HL i SL. Przygotowanie do mocków, matury i IA.',
        h1: 'Korepetycje z matematyki IB: AA i AI',
        intro: 'Math AA i Math AI to dwa różne przedmioty, z innym programem i innym podejściem do kalkulatora. Dlatego wybierasz korepetytora, który zna dokładnie Twój kurs i poziom.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Zaległości z konkretnych działów, np. rachunek różniczkowy, funkcje, statystyka', 'Rozwiązywanie past papers i praca z markscheme', 'Sprawne korzystanie z kalkulatora graficznego', 'Wybór tematu i struktura Mathematics IA (exploration)'] },
          { heading: 'Jak wygląda egzamin', items: ['SL: Paper 1 i Paper 2', 'HL: dodatkowo Paper 3 z dłuższymi zadaniami problemowymi', 'AA: Paper 1 bez kalkulatora; AI: kalkulator na wszystkich arkuszach', 'IA stanowi 20% oceny końcowej'] },
        ],
        faq: [
          { q: 'Czym różni się Math AA od Math AI?', a: 'AA kładzie nacisk na algebrę, dowody i analizę matematyczną. AI skupia się na modelowaniu, statystyce i zastosowaniach, z kalkulatorem na każdym arkuszu.' },
          ibPrice.pl, ONLINE_FAQ.pl,
        ],
      },
      en: {
        label: 'IB Maths (AA and AI)',
        title: 'IB Maths Tutor Online – AA and AI, HL and SL | Studilly',
        description: 'Online IB Maths tutoring in Analysis and Approaches and Applications and Interpretation, HL and SL. Prepare for mocks, final exams and your IA.',
        h1: 'IB Maths tutoring: AA and AI',
        intro: 'Maths AA and Maths AI are different subjects, with different content and different calculator rules. That is why you choose a tutor who knows your exact course and level.',
        sections: [
          { heading: 'What we help with', items: ['Catching up on specific topics such as calculus, functions or statistics', 'Working through past papers and markschemes', 'Using your graphic display calculator well', 'Choosing a topic and structure for your Maths IA (exploration)'] },
          { heading: 'How the exam works', items: ['SL: Paper 1 and Paper 2', 'HL: also Paper 3, with longer problem-solving questions', 'AA: no calculator on Paper 1; AI: calculator on every paper', 'The IA counts for 20% of the final grade'] },
        ],
        faq: [
          { q: 'What is the difference between Maths AA and Maths AI?', a: 'AA focuses on algebra, proof and calculus. AI focuses on modelling, statistics and applications, with a calculator on every paper.' },
          ibPrice.en, ONLINE_FAQ.en,
        ],
      },
    },
  },
  {
    slug: 'ekonomia-ib',
    price: RATE_IB_PLN,
    ctaPath: 'login',
    tutorPattern: /Economics/i,
    copy: {
      pl: {
        label: 'Ekonomia IB',
        title: 'Korepetycje z ekonomii IB – HL i SL online | Studilly',
        description: 'Korepetycje online z ekonomii IB, HL i SL: eseje, wykresy, analiza danych, Paper 3 i commentaries do IA. Wybierz korepetytora i umów zajęcia.',
        h1: 'Korepetycje z ekonomii IB',
        intro: 'W ekonomii IB sama teoria nie wystarczy. Punkty daje dobry wykres, przykład z życia i ewaluacja, i właśnie tego uczymy na zajęciach.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Mikroekonomia, makroekonomia i gospodarka światowa', 'Budowa eseju do Paper 1 i ewaluacja na 15 punktów', 'Rysowanie i opisywanie wykresów', 'Wybór artykułów i struktura trzech commentaries do IA'] },
          { heading: 'Jak wygląda egzamin', items: ['Paper 1: esej', 'Paper 2: analiza tekstu i danych', 'Paper 3 (tylko HL): zadania obliczeniowe i rekomendacja polityki gospodarczej', 'IA: portfolio trzech commentaries, 30% oceny na SL i 20% na HL'] },
        ],
        faq: [
          { q: 'Czy pomagacie z commentaries do IA?', a: 'Tak. Na zajęciach omawiamy wybór artykułu, wykresy i ewaluację. Możesz też zamówić pisemne sprawdzenie jednego commentary lub całego portfolio.' },
          ibPrice.pl, ONLINE_FAQ.pl,
        ],
      },
      en: {
        label: 'IB Economics',
        title: 'IB Economics Tutor Online – HL and SL | Studilly',
        description: 'Online IB Economics tutoring, HL and SL: essays, diagrams, data response, Paper 3 and IA commentaries. Choose your tutor and book a class.',
        h1: 'IB Economics tutoring',
        intro: 'In IB Economics, knowing the theory is not enough. Marks come from a clear diagram, a real-world example and evaluation, and that is what we practise in class.',
        sections: [
          { heading: 'What we help with', items: ['Microeconomics, macroeconomics and the global economy', 'Structuring Paper 1 essays and evaluating for the 15-mark question', 'Drawing and explaining diagrams', 'Choosing articles and structuring your three IA commentaries'] },
          { heading: 'How the exam works', items: ['Paper 1: essay', 'Paper 2: text and data response', 'Paper 3 (HL only): calculations and a policy recommendation', 'IA: a portfolio of three commentaries, 30% of the grade at SL and 20% at HL'] },
        ],
        faq: [
          { q: 'Do you help with IA commentaries?', a: 'Yes. In class we work on choosing an article, diagrams and evaluation. You can also order written feedback on one commentary or the full portfolio.' },
          ibPrice.en, ONLINE_FAQ.en,
        ],
      },
    },
  },
  {
    slug: 'biologia-ib',
    price: RATE_IB_PLN,
    ctaPath: 'login',
    tutorPattern: /Biology/i,
    copy: {
      pl: {
        label: 'Biologia IB',
        title: 'Korepetycje z biologii IB – HL i SL online | Studilly',
        description: 'Korepetycje online z biologii IB, HL i SL, według aktualnego programu. Przygotowanie do mocków, matury i IA ze studentami medycyny i nauk ścisłych.',
        h1: 'Korepetycje z biologii IB',
        intro: 'Program biologii IB zmienił się od sesji egzaminacyjnej 2025, więc starsze notatki i arkusze pasują tylko częściowo. Na zajęciach pracujemy według aktualnego sylabusa.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Cztery działy programu: jedność i różnorodność, budowa i funkcja, interakcje i współzależność, ciągłość i zmiana', 'Precyzyjne odpowiedzi zgodne z markscheme', 'Pytania oparte na danych', 'Pytanie badawcze i analiza wyników do IA'] },
          { heading: 'Jak wygląda egzamin', items: ['Paper 1: pytania wielokrotnego wyboru (1A) i pytania oparte na danych (1B)', 'Paper 2: pytania krótkie i dłuższe wypowiedzi', 'IA: badanie naukowe, 20% oceny końcowej'] },
        ],
        faq: [
          { q: 'Czy uczycie według nowego programu?', a: 'Tak, pracujemy według programu z pierwszą sesją egzaminacyjną w 2025 roku. Podaj korepetytorowi rok swojej matury, a dobierze odpowiednie arkusze.' },
          ibPrice.pl, ONLINE_FAQ.pl,
        ],
      },
      en: {
        label: 'IB Biology',
        title: 'IB Biology Tutor Online – HL and SL | Studilly',
        description: 'Online IB Biology tutoring, HL and SL, for the current syllabus. Prepare for mocks, finals and your IA with medicine and science students.',
        h1: 'IB Biology tutoring',
        intro: 'The IB Biology syllabus changed from the 2025 exams, so older notes and papers only partly fit. In class we work from the current syllabus.',
        sections: [
          { heading: 'What we help with', items: ['The four themes: unity and diversity, form and function, interaction and interdependence, continuity and change', 'Precise answers that match the markscheme', 'Data-based questions', 'Your research question and data analysis for the IA'] },
          { heading: 'How the exam works', items: ['Paper 1: multiple choice (1A) and data-based questions (1B)', 'Paper 2: short-answer and extended-response questions', 'IA: a scientific investigation, 20% of the final grade'] },
        ],
        faq: [
          { q: 'Do you teach the new syllabus?', a: 'Yes, we work from the syllabus first examined in 2025. Tell your tutor your exam year and they will pick the right papers.' },
          ibPrice.en, ONLINE_FAQ.en,
        ],
      },
    },
  },
  {
    slug: 'chemia-ib',
    price: RATE_IB_PLN,
    ctaPath: 'login',
    tutorPattern: /Chemistry/i,
    copy: {
      pl: {
        label: 'Chemia IB',
        title: 'Korepetycje z chemii IB – HL i SL online | Studilly',
        description: 'Korepetycje online z chemii IB, HL i SL, według aktualnego programu: stechiometria, chemia organiczna, równowagi, past papers i IA.',
        h1: 'Korepetycje z chemii IB',
        intro: 'W chemii IB każdy temat opiera się na poprzednim. Korepetytor znajdzie miejsce, w którym zaczęły się braki, i przejdzie z Tobą dalej krok po kroku.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Stechiometria i zadania obliczeniowe', 'Wiązania, energetyka, kinetyka i równowagi', 'Chemia organiczna i mechanizmy reakcji', 'Projekt doświadczenia i analiza niepewności w IA'] },
          { heading: 'Jak wygląda egzamin', items: ['Paper 1: pytania wielokrotnego wyboru (1A) i pytania oparte na danych (1B)', 'Paper 2: pytania krótkie i dłuższe wypowiedzi', 'IA: badanie naukowe, 20% oceny końcowej'] },
        ],
        faq: [
          { q: 'Czy uczycie według nowego programu?', a: 'Tak, pracujemy według programu z pierwszą sesją egzaminacyjną w 2025 roku, podzielonego na Structure i Reactivity.' },
          ibPrice.pl, ONLINE_FAQ.pl,
        ],
      },
      en: {
        label: 'IB Chemistry',
        title: 'IB Chemistry Tutor Online – HL and SL | Studilly',
        description: 'Online IB Chemistry tutoring, HL and SL, for the current syllabus: stoichiometry, organic chemistry, equilibrium, past papers and the IA.',
        h1: 'IB Chemistry tutoring',
        intro: 'In IB Chemistry every topic builds on the last. Your tutor finds where the gaps started and works forward with you step by step.',
        sections: [
          { heading: 'What we help with', items: ['Stoichiometry and calculation questions', 'Bonding, energetics, kinetics and equilibrium', 'Organic chemistry and reaction mechanisms', 'Experiment design and uncertainty analysis for the IA'] },
          { heading: 'How the exam works', items: ['Paper 1: multiple choice (1A) and data-based questions (1B)', 'Paper 2: short-answer and extended-response questions', 'IA: a scientific investigation, 20% of the final grade'] },
        ],
        faq: [
          { q: 'Do you teach the new syllabus?', a: 'Yes, we work from the syllabus first examined in 2025, which is organised into Structure and Reactivity.' },
          ibPrice.en, ONLINE_FAQ.en,
        ],
      },
    },
  },
  {
    slug: 'angielski-ib',
    price: RATE_IB_PLN,
    ctaPath: 'login',
    tutorPattern: /English [AB]\b(?! EE)/,
    copy: {
      pl: {
        label: 'Angielski IB (A i B)',
        title: 'Korepetycje z angielskiego IB – English A i B | Studilly',
        description: 'Korepetycje online z English A i English B w programie IB, HL i SL: analiza tekstu, Paper 1 i 2, individual oral oraz HL essay.',
        h1: 'Korepetycje z angielskiego IB: English A i English B',
        intro: 'English A to analiza literatury i języka, a English B to sprawna komunikacja. Pomagamy w obu i ćwiczymy dokładnie te formy, które czekają na egzaminie.',
        sections: [
          { heading: 'English A: Language and Literature', items: ['Paper 1: analiza nieznanego tekstu', 'Paper 2: esej porównawczy', 'Individual oral: wybór global issue i fragmentów', 'HL essay: pytanie, teza i struktura'] },
          { heading: 'English B', items: ['Paper 1: pisanie w różnych formach', 'Paper 2: czytanie i słuchanie ze zrozumieniem', 'Individual oral: praca z bodźcem i swobodna rozmowa', 'Słownictwo i gramatyka dopasowane do poziomu'] },
        ],
        faq: [
          { q: 'Czy przygotowujecie do individual oral?', a: 'Tak. Ćwiczymy pełną wypowiedź na czas, a korepetytor zadaje pytania i omawia wynik według kryteriów IB.' },
          ibPrice.pl, ONLINE_FAQ.pl,
        ],
      },
      en: {
        label: 'IB English (A and B)',
        title: 'IB English Tutor Online – English A and B | Studilly',
        description: 'Online tutoring for IB English A and English B, HL and SL: textual analysis, Paper 1 and 2, the individual oral and the HL essay.',
        h1: 'IB English tutoring: English A and English B',
        intro: 'English A is about analysing literature and language, while English B is about communicating well. We help with both and practise the exact tasks you will face.',
        sections: [
          { heading: 'English A: Language and Literature', items: ['Paper 1: analysis of an unseen text', 'Paper 2: comparative essay', 'Individual oral: choosing a global issue and extracts', 'HL essay: question, thesis and structure'] },
          { heading: 'English B', items: ['Paper 1: writing in different text types', 'Paper 2: reading and listening comprehension', 'Individual oral: working with a stimulus and open conversation', 'Vocabulary and grammar matched to your level'] },
        ],
        faq: [
          { q: 'Do you prepare students for the individual oral?', a: 'Yes. We practise the full oral to time, then your tutor asks questions and goes through your result against the IB criteria.' },
          ibPrice.en, ONLINE_FAQ.en,
        ],
      },
    },
  },
  {
    slug: 'tok-ib',
    price: RATE_IB_PLN,
    ctaPath: 'login',
    tutorPattern: /\bTOK\b/,
    copy: {
      pl: {
        label: 'TOK',
        title: 'Korepetycje TOK – esej i exhibition IB | Studilly',
        description: 'Pomoc z Theory of Knowledge: wybór tytułu eseju TOK, knowledge questions, obiekty do exhibition i informacja zwrotna według kryteriów IB.',
        h1: 'Korepetycje z TOK: esej i exhibition',
        intro: 'TOK rzadko sprawia trudność przez brak wiedzy. Zwykle chodzi o to, jak zbudować argument. Na zajęciach zamieniamy luźne pomysły w jasną odpowiedź na pytanie.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Wybór i rozbiór prescribed title', 'Dobór przykładów i kontrargumentów', 'Trzy obiekty do exhibition i ich związek z promptem', 'Struktura i spójność argumentu'] },
          { heading: 'Jak oceniany jest TOK', items: ['Exhibition: trzy obiekty i komentarz do 950 słów, jedna trzecia oceny', 'Esej: do 1600 słów na jeden z tytułów IB, dwie trzecie oceny', 'Razem z Extended Essay TOK może dać do 3 punktów bonusowych'] },
        ],
        faq: [
          { q: 'Czy napiszecie za mnie esej TOK?', a: `Nie. Pomagamy zrozumieć pytanie i poprawić argument, ale tekst zawsze piszesz samodzielnie, zgodnie z zasadami IB. Możesz też zamówić pisemne sprawdzenie eseju za ${WORK_CHECK_CONFIG.tok_essay.price} zł.` },
          ibPrice.pl, ONLINE_FAQ.pl,
        ],
      },
      en: {
        label: 'TOK',
        title: 'TOK Tutor – Essay and Exhibition Help | Studilly',
        description: 'Help with Theory of Knowledge: choosing a TOK essay title, knowledge questions, exhibition objects and feedback against the IB criteria.',
        h1: 'TOK tutoring: essay and exhibition',
        intro: 'TOK is rarely hard because of missing knowledge. Usually the challenge is building an argument. In class we turn loose ideas into a clear answer to the question.',
        sections: [
          { heading: 'What we help with', items: ['Choosing and unpacking a prescribed title', 'Finding examples and counterarguments', 'Three exhibition objects and how they link to the prompt', 'Structure and a consistent argument'] },
          { heading: 'How TOK is assessed', items: ['Exhibition: three objects and up to 950 words of commentary, one third of the grade', 'Essay: up to 1,600 words on one of the IB titles, two thirds of the grade', 'Together with the Extended Essay, TOK can earn up to 3 bonus points'] },
        ],
        faq: [
          { q: 'Will you write my TOK essay for me?', a: `No. We help you understand the question and strengthen your argument, but you always write the text yourself, in line with IB rules. You can also order written feedback on your essay for ${WORK_CHECK_CONFIG.tok_essay.price} PLN.` },
          ibPrice.en, ONLINE_FAQ.en,
        ],
      },
    },
  },
  {
    slug: 'extended-essay',
    price: WORK_CHECK_CONFIG.extended_essay.price,
    priceFrom: true,
    perPiece: true,
    ctaPath: '/written-work-check',
    tutorPattern: /\bEE\b/,
    copy: {
      pl: {
        label: 'Extended Essay',
        title: 'Extended Essay – pomoc i sprawdzanie EE | Studilly',
        description: 'Pomoc z Extended Essay: temat, research question, struktura i pisemna informacja zwrotna według kryteriów IB w ciągu 5 dni roboczych.',
        h1: 'Pomoc z Extended Essay',
        intro: 'Dobre EE zaczyna się od wąskiego pytania badawczego. Pomagamy je znaleźć, ułożyć plan i sprawdzić gotowy tekst, zanim oddasz go w szkole.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Zawężenie tematu i research question', 'Dobór źródeł i plan pracy', 'Struktura argumentu i analiza', 'Przypisy, bibliografia i refleksje'] },
          { heading: 'Co obejmuje sprawdzenie', items: ['Komentarze bezpośrednio w tekście', 'Podsumowanie według każdego kryterium IB', 'Szacowany przedział punktowy', 'Odpowiedź w ciągu 5 dni roboczych'] },
        ],
        faq: [
          { q: 'Ile słów może mieć Extended Essay?', a: 'Maksymalnie 4000 słów. Egzaminator nie czyta tekstu powyżej limitu, więc ważne argumenty muszą zmieścić się wcześniej.' },
          { q: 'Czy to zgodne z zasadami IB?', a: 'Tak. Komentujemy i oceniamy, ale nie piszemy ani nie redagujemy pracy. Wszystkie zmiany wprowadzasz samodzielnie.' },
          { q: 'Ile to kosztuje?', a: `Sprawdzenie EE kosztuje od ${WORK_CHECK_CONFIG.extended_essay.price} zł. Możesz też umówić zajęcia 1:1 za ${RATE_IB_PLN} zł za godzinę.` },
        ],
      },
      en: {
        label: 'Extended Essay',
        title: 'Extended Essay Help and Feedback | Studilly',
        description: 'Extended Essay help: topic, research question, structure and written feedback against the IB criteria within 5 working days.',
        h1: 'Extended Essay help',
        intro: 'A good EE starts with a narrow research question. We help you find it, plan your work and check your draft before you hand it in at school.',
        sections: [
          { heading: 'What we help with', items: ['Narrowing your topic and research question', 'Finding sources and planning your work', 'Argument structure and analysis', 'Citations, bibliography and reflections'] },
          { heading: 'What a check includes', items: ['Comments directly in your text', 'A summary against each IB criterion', 'An estimated mark range', 'Feedback within 5 working days'] },
        ],
        faq: [
          { q: 'How long can an Extended Essay be?', a: 'Up to 4,000 words. Examiners do not read past the limit, so your key arguments need to come before it.' },
          { q: 'Is this allowed under IB rules?', a: 'Yes. We comment and assess, but we do not write or edit your work. You make all the changes yourself.' },
          { q: 'How much does it cost?', a: `An EE check starts at ${WORK_CHECK_CONFIG.extended_essay.price} PLN. You can also book one-to-one classes at ${RATE_IB_PLN} PLN per hour.` },
        ],
      },
    },
  },
  {
    slug: 'internal-assessment-ia',
    price: WORK_CHECK_CONFIG.econ_commentary.price,
    priceFrom: true,
    perPiece: true,
    ctaPath: '/written-work-check',
    tutorPattern: null,
    copy: {
      pl: {
        label: 'Internal Assessment (IA)',
        title: 'Sprawdzanie IA – Internal Assessment IB | Studilly',
        description: 'Pomoc i sprawdzanie IA z matematyki, ekonomii i innych przedmiotów IB. Komentarze według kryteriów i szacowany przedział punktowy w 5 dni roboczych.',
        h1: 'Pomoc z IA: Internal Assessment',
        intro: 'IA to część oceny, na którą masz największy wpływ przed egzaminem. Sprawdzamy ją według kryteriów Twojego przedmiotu i pokazujemy, gdzie można jeszcze zdobyć punkty.',
        sections: [
          { heading: 'Co sprawdzamy', items: [`Ekonomia, jeden commentary: ${WORK_CHECK_CONFIG.econ_commentary.price} zł`, `Ekonomia, całe portfolio: ${WORK_CHECK_CONFIG.econ_portfolio.price} zł`, `Matematyka (exploration): ${WORK_CHECK_CONFIG.maths_ia.price} zł`, `Inne przedmioty: od ${WORK_CHECK_CONFIG.ia_other.price} zł`] },
          { heading: 'Co dostajesz', items: ['Komentarze bezpośrednio w tekście', 'Podsumowanie według każdego kryterium IB', 'Szacowany przedział punktowy', 'Odpowiedź w ciągu 5 dni roboczych'] },
        ],
        faq: [
          { q: 'Kiedy najlepiej wysłać IA do sprawdzenia?', a: 'Gdy masz pełną wersję roboczą i co najmniej dwa tygodnie do szkolnego terminu. Zostanie wtedy czas na poprawki.' },
          { q: 'Czy to zgodne z zasadami IB?', a: 'Tak. Komentujemy i oceniamy, ale nie piszemy ani nie redagujemy pracy. Wszystkie zmiany wprowadzasz samodzielnie.' },
          { q: 'Dopiero wybieram temat. Możecie pomóc?', a: `Tak. Umów zajęcia 1:1 z korepetytorem swojego przedmiotu za ${RATE_IB_PLN} zł za godzinę i ustalcie temat razem.` },
        ],
      },
      en: {
        label: 'Internal Assessment (IA)',
        title: 'IB IA Help and Feedback – Internal Assessment | Studilly',
        description: 'IA help and feedback for Maths, Economics and other IB subjects. Comments against the criteria and an estimated mark range within 5 working days.',
        h1: 'Internal Assessment (IA) help',
        intro: 'Your IA is the part of your grade you control most before the exams. We check it against your subject’s criteria and show you where more marks are available.',
        sections: [
          { heading: 'What we check', items: [`Economics, one commentary: ${WORK_CHECK_CONFIG.econ_commentary.price} PLN`, `Economics, full portfolio: ${WORK_CHECK_CONFIG.econ_portfolio.price} PLN`, `Maths (exploration): ${WORK_CHECK_CONFIG.maths_ia.price} PLN`, `Other subjects: from ${WORK_CHECK_CONFIG.ia_other.price} PLN`] },
          { heading: 'What you get', items: ['Comments directly in your text', 'A summary against each IB criterion', 'An estimated mark range', 'Feedback within 5 working days'] },
        ],
        faq: [
          { q: 'When should I send my IA for a check?', a: 'When you have a full draft and at least two weeks before your school deadline. That leaves time for changes.' },
          { q: 'Is this allowed under IB rules?', a: 'Yes. We comment and assess, but we do not write or edit your work. You make all the changes yourself.' },
          { q: 'I am still choosing a topic. Can you help?', a: `Yes. Book a one-to-one class with a tutor in your subject at ${RATE_IB_PLN} PLN per hour and work out the topic together.` },
        ],
      },
    },
  },
  {
    slug: 'sat',
    price: RATE_SAT_PREPARATION_PLN,
    ctaPath: 'login',
    tutorPattern: /\bSAT\b/,
    copy: {
      pl: {
        label: 'SAT',
        title: 'Korepetycje SAT online – przygotowanie do egzaminu | Studilly',
        description: 'Przygotowanie do cyfrowego SAT online 1:1: Reading and Writing oraz Math. Ucz się z osobami, które same dobrze zdały SAT.',
        h1: 'Przygotowanie do SAT',
        intro: 'SAT sprawdza nie tylko wiedzę, ale też strategię i tempo. Zaczynamy od testu próbnego, a potem ćwiczymy to, co najszybciej podniesie Twój wynik.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Test próbny i plan nauki do terminu egzaminu', 'Reading and Writing: gramatyka, słownictwo w kontekście, analiza', 'Math: algebra, funkcje, analiza danych', 'Zarządzanie czasem i strategia przy modułach adaptacyjnych'] },
          { heading: 'Jak wygląda egzamin', items: ['W pełni cyfrowy, trwa nieco ponad 2 godziny', 'Dwie części: Reading and Writing oraz Math', 'Wynik od 400 do 1600 punktów'] },
        ],
        faq: [
          { q: 'Ile wcześniej zacząć przygotowania?', a: 'Najlepiej 2–3 miesiące przed egzaminem. Jeśli masz mniej czasu, korepetytor skupi się na zadaniach, które dają najwięcej punktów.' },
          priceFaq(RATE_SAT_PREPARATION_PLN).pl, ONLINE_FAQ.pl,
        ],
      },
      en: {
        label: 'SAT',
        title: 'SAT Tutor Online – Exam Preparation | Studilly',
        description: 'One-to-one online preparation for the digital SAT: Reading and Writing, and Math. Learn from people who did well on the SAT themselves.',
        h1: 'SAT preparation',
        intro: 'The SAT tests strategy and pacing as well as knowledge. We start with a practice test, then work on what will raise your score fastest.',
        sections: [
          { heading: 'What we help with', items: ['A practice test and a study plan up to your exam date', 'Reading and Writing: grammar, words in context, analysis', 'Math: algebra, functions, data analysis', 'Time management and strategy for the adaptive modules'] },
          { heading: 'How the exam works', items: ['Fully digital, a little over 2 hours long', 'Two sections: Reading and Writing, and Math', 'Scored from 400 to 1600'] },
        ],
        faq: [
          { q: 'How early should I start?', a: 'Ideally 2–3 months before the exam. If you have less time, your tutor will focus on the questions that bring the most points.' },
          priceFaq(RATE_SAT_PREPARATION_PLN).en, ONLINE_FAQ.en,
        ],
      },
    },
  },
  {
    slug: 'aplikacje-na-studia-za-granica',
    price: RATE_UNIVERSITY_APPLICATION_SUPPORT_PLN,
    ctaPath: 'login',
    tutorPattern: /Appl|UCAS/,
    copy: {
      pl: {
        label: 'Aplikacje na studia za granicą',
        title: 'Pomoc w aplikacji na studia za granicą – UCAS, USA, UE | Studilly',
        description: 'Pomoc w aplikacji na studia w Wielkiej Brytanii, USA, Kanadzie i Europie: wybór uczelni, UCAS, personal statement. Od osób, które same się dostały.',
        h1: 'Pomoc w aplikacji na studia za granicą',
        intro: 'Każdy kraj ma inne terminy, dokumenty i oczekiwania. Pracujesz z osobą, która sama przeszła rekrutację w kraju, do którego aplikujesz.',
        sections: [
          { heading: 'W czym pomagamy', items: ['Wybór uczelni i kierunku pod Twoje wyniki, budżet i plany', 'Personal statement i listy motywacyjne', 'Harmonogram dokumentów i terminów', 'Przygotowanie do egzaminów wstępnych'] },
          { heading: 'Dokąd pomagamy aplikować', items: ['Wielka Brytania (UCAS) i Irlandia', 'Holandia, Belgia, Francja i Dania', 'Włochy i Hiszpania, m.in. Bocconi, IE i ESADE', 'USA i Kanada'] },
        ],
        faq: [
          { q: 'Kiedy zacząć przygotowania?', a: 'Najlepiej rok przed rozpoczęciem studiów lub wcześniej. Terminy różnią się między krajami, więc zacznij od ustalenia listy uczelni.' },
          { q: 'Czy napiszecie za mnie personal statement?', a: 'Nie. Pomagamy znaleźć temat, ułożyć strukturę i dopracować tekst, ale praca zostaje Twoja.' },
          priceFaq(RATE_UNIVERSITY_APPLICATION_SUPPORT_PLN).pl,
        ],
      },
      en: {
        label: 'University applications abroad',
        title: 'University Application Help – UK, US, Europe | Studilly',
        description: 'Help applying to universities in the UK, US, Canada and Europe: choosing universities, UCAS and personal statements, from people who got in.',
        h1: 'Help with university applications abroad',
        intro: 'Every country has its own deadlines, documents and expectations. You work with someone who has been through admissions in the country you are applying to.',
        sections: [
          { heading: 'What we help with', items: ['Choosing universities and courses for your grades, budget and plans', 'Personal statements and motivation letters', 'A timeline for documents and deadlines', 'Preparing for entrance exams'] },
          { heading: 'Where we help you apply', items: ['The UK (UCAS) and Ireland', 'The Netherlands, Belgium, France and Denmark', 'Italy and Spain, including Bocconi, IE and ESADE', 'The US and Canada'] },
        ],
        faq: [
          { q: 'When should I start?', a: 'Ideally a year or more before your course begins. Deadlines differ between countries, so start by agreeing your list of universities.' },
          { q: 'Will you write my personal statement?', a: 'No. We help you find your story, build the structure and polish the text, but the work stays yours.' },
          priceFaq(RATE_UNIVERSITY_APPLICATION_SUPPORT_PLN).en,
        ],
      },
    },
  },
];

export function getSubjectPage(slug: string): SubjectPage | undefined {
  return SUBJECT_PAGES.find((p) => p.slug === slug);
}

export function subjectPath(slug: string): string {
  return `${SUBJECT_BASE}/${slug}`;
}
