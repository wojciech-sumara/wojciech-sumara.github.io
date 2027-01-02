import type { L, LList } from './types';

/**
 * The AI page (ai/): how artificial intelligence began, how it works, where it is going, what agents are and what it
 * means for testing. Every text is in both languages ({ en, pl }); src/render/ai.ts writes them into the page while
 * building. The same texts are what the page's tokenizer and mini language model learn from (src/ai/corpus.ts
 * collects every { en, pl } text here, in this order; the model leaves out the stories of the timeline), so its
 * definitions are written as plain sentences ("An agent is …").
 */

export type EventIcon =
  | 'neuron'
  | 'question'
  | 'spark'
  | 'perceptron'
  | 'chat'
  | 'winter'
  | 'backprop'
  | 'chess'
  | 'image'
  | 'go'
  | 'attention'
  | 'scale'
  | 'multimodal'
  | 'reason'
  | 'agent';

/** A point on the timeline. `winter`: a time when the money and the hope ran out. */
export interface AiEvent {
  year: number;
  title: L;
  text: L;
  icon: EventIcon;
  winter?: boolean;
}

export interface AiCard {
  title: L;
  text: L;
  tag?: L;
}

/** One line of the agent's example task: where in its loop it is, and what it says or does (`tool`: a tool call). */
export interface AgentLine {
  station: 'plan' | 'act' | 'observe' | 'decide';
  text: L;
  tool?: boolean;
}

export interface AiTerm {
  term: L;
  text: L;
}

const same = (text: string): L => ({ en: text, pl: text });

export const ai = {
  kicker: { en: 'Artificial intelligence', pl: 'Sztuczna inteligencja' },
  title: { en: 'AI: from a spark to agents', pl: 'AI: od iskry do agentów' },
  lead: {
    en: 'How artificial intelligence began, how it works inside, where it is going and what AI agents are. With a small neural network you can train right here, in your browser.',
    pl: 'Jak zaczęła się sztuczna inteligencja, jak działa w środku, dokąd zmierza i czym są agenci AI. Z małą siecią neuronową, którą możesz wytrenować tutaj, w swojej przeglądarce.',
  },
  intro: {
    en: 'A point of light gathers, bursts, and its particles settle into a neural network: layers of neurons and the connections between them, with signals running through.',
    pl: 'Punkt światła zbiera się i wybucha, a jego cząsteczki układają się w sieć neuronową: warstwy neuronów i połączenia między nimi, przez które płyną sygnały.',
  },
  replay: { en: 'Play the big bang again', pl: 'Odtwórz wybuch jeszcze raz' },
  stats: {
    neuron: { en: 'the first artificial neuron', pl: 'pierwszy sztuczny neuron' },
    gpt3: { en: 'parameters of GPT-3 (2020)', pl: 'parametrów GPT-3 (2020)' },
    gpt3Unit: { en: 'billion', pl: 'mld' },
    mini: { en: 'parameters of the mini model on this page', pl: 'parametrów mini modelu na tej stronie' },
    servers: { en: 'servers: everything runs in your browser', pl: 'serwerów: wszystko działa w przeglądarce' },
  },
  contents: { en: 'Contents', pl: 'Spis treści' },

  history: {
    id: 'history',
    title: { en: 'Where it began', pl: 'Od czego się zaczęło' },
    lead: {
      en: 'Artificial intelligence is older than it seems. Its history is a story of big promises, two long winters and a comeback that began when data, computing power and neural networks finally met.',
      pl: 'Sztuczna inteligencja jest starsza, niż się wydaje. Jej historia to wielkie obietnice, dwie długie zimy i powrót, który zaczął się, gdy w końcu spotkały się dane, moc obliczeniowa i sieci neuronowe.',
    },
    yearLabel: { en: 'Year', pl: 'Rok' },
    winterLabel: { en: 'AI winter', pl: 'Zima AI' },
    events: [
      {
        year: 1943,
        icon: 'neuron',
        title: { en: 'The first artificial neuron', pl: 'Pierwszy sztuczny neuron' },
        text: {
          en: 'Neurophysiologist Warren McCulloch and the young logician Walter Pitts describe a neuron as a simple logical unit: it adds up the signals coming in and fires when the sum passes a threshold. They show that a network of such neurons can, in principle, compute any logical function, so thinking could be described as calculation. Their neurons cannot learn yet: every connection is set by hand. Still, the paper inspires John von Neumann when he describes a computer that keeps its program in memory in 1945, and every neural network since starts from this picture.',
          pl: 'Neurofizjolog Warren McCulloch i młody logik Walter Pitts opisują neuron jako prostą jednostkę logiczną: sumuje sygnały wejściowe i odpala, gdy suma przekroczy próg. Pokazują, że sieć takich neuronów może w zasadzie obliczyć dowolną funkcję logiczną, więc myślenie da się opisać jak obliczenia. Ich neurony jeszcze się nie uczą: każde połączenie ustawia się ręcznie. Mimo to praca inspiruje Johna von Neumanna, gdy w 1945 roku opisuje komputer, który trzyma program w pamięci, a każda późniejsza sieć neuronowa zaczyna się od tego obrazu.',
        },
      },
      {
        year: 1950,
        icon: 'question',
        title: { en: 'Can machines think?', pl: 'Czy maszyny mogą myśleć?' },
        text: {
          en: 'In the paper “Computing Machinery and Intelligence” Alan Turing asks whether machines can think, and replaces the question with a game. A judge writes with two hidden partners, a person and a machine, and tries to tell which is which. If the judge cannot, says Turing, we have no good reason to say that the machine does not think. He predicts that around the year 2000 machines will fool an average judge at least three times in ten after five minutes of questions, and suggests building a machine that learns like a child instead of programming an adult mind. The imitation game is remembered as the Turing test.',
          pl: 'W pracy „Computing Machinery and Intelligence” Alan Turing pyta, czy maszyny mogą myśleć, i zastępuje to pytanie grą. Sędzia pisze z dwojgiem ukrytych rozmówców, człowiekiem i maszyną, i próbuje zgadnąć, kto jest kim. Jeśli nie potrafi, to według Turinga nie mamy dobrego powodu twierdzić, że maszyna nie myśli. Przewiduje, że około roku 2000 maszyny po pięciu minutach pytań zmylą przeciętnego sędziego co najmniej trzy razy na dziesięć, i proponuje zbudować maszynę, która uczy się jak dziecko, zamiast programować umysł dorosłego. Gra w naśladowanie przechodzi do historii jako test Turinga.',
        },
      },
      {
        year: 1956,
        icon: 'spark',
        title: { en: 'AI gets its name', pl: 'AI dostaje nazwę' },
        text: {
          en: 'In a proposal written the year before, John McCarthy, Marvin Minsky, Nathaniel Rochester and Claude Shannon use the words “artificial intelligence” for the first time. They claim that every feature of intelligence can in principle be described so precisely that a machine can simulate it, and that a small group of scientists can make real progress in one summer. The workshop at Dartmouth College runs for about eight weeks. Allen Newell and Herbert Simon bring the Logic Theorist, a program that proves theorems from Principia Mathematica. The summer does not solve intelligence, but it gives the field its name, its first programs and a lot of optimism.',
          pl: 'We wniosku napisanym rok wcześniej John McCarthy, Marvin Minsky, Nathaniel Rochester i Claude Shannon po raz pierwszy używają określenia „artificial intelligence”, czyli sztuczna inteligencja. Twierdzą, że każdą cechę inteligencji da się w zasadzie opisać tak dokładnie, by maszyna mogła ją naśladować, i że mała grupa naukowców może zrobić duży postęp w ciągu jednego lata. Warsztaty w Dartmouth College trwają około ośmiu tygodni. Allen Newell i Herbert Simon pokazują na nich Logic Theorist, program, który dowodzi twierdzeń z Principia Mathematica. Lato nie rozwiązuje zagadki inteligencji, ale daje dziedzinie nazwę, pierwsze programy i dużo optymizmu.',
        },
      },
      {
        year: 1958,
        icon: 'perceptron',
        title: { en: 'The perceptron learns', pl: 'Perceptron się uczy' },
        text: {
          en: 'Psychologist Frank Rosenblatt runs the perceptron at the Cornell Aeronautical Laboratory, first as a program on an IBM 704 computer. It learns from examples: when it answers wrong, it moves its weights a little towards the right answer, and after enough examples it tells simple shapes apart. Later he builds the Mark I Perceptron, with a camera of 400 photocells and weights set by potentiometers turned by electric motors. The New York Times reports that the US Navy expects such a machine to walk, talk, see and be conscious of its existence. The promise is far bigger than the machine, but learning the weights from examples is still how networks learn today.',
          pl: 'Psycholog Frank Rosenblatt uruchamia perceptron w Cornell Aeronautical Laboratory, najpierw jako program na komputerze IBM 704. Perceptron uczy się na przykładach: gdy odpowie źle, przesuwa swoje wagi odrobinę w stronę dobrej odpowiedzi, a po wielu przykładach odróżnia proste kształty. Później Rosenblatt buduje Mark I Perceptron z kamerą z 400 fotokomórek i wagami ustawianymi przez potencjometry, które obracają silniki elektryczne. „New York Times” pisze, że marynarka wojenna USA spodziewa się maszyny, która będzie chodzić, mówić, widzieć i będzie świadoma swojego istnienia. Obietnica jest dużo większa niż maszyna, ale sieci do dziś uczą się właśnie tak: dopasowując wagi do przykładów.',
        },
      },
      {
        year: 1966,
        icon: 'chat',
        title: { en: 'ELIZA, the first chatbot', pl: 'ELIZA, pierwszy chatbot' },
        text: {
          en: 'Joseph Weizenbaum at MIT writes ELIZA, a program that chats in plain text. Its best known script, DOCTOR, plays a psychotherapist: it looks for key words and turns what you write back at you, so “My boyfriend made me come here” comes back as “Your boyfriend made you come here”. It understands nothing, and people confide in it anyway: Weizenbaum’s secretary asks him to leave the room so she can talk to it alone. Seeing understanding in a program that only matches patterns is still called the ELIZA effect. Weizenbaum is so troubled by it that he later writes a book warning against handing human judgement over to computers.',
          pl: 'Joseph Weizenbaum z MIT pisze ELIZĘ, program, który rozmawia tekstem. Jej najsłynniejszy skrypt, DOCTOR, udaje psychoterapeutę: szuka słów kluczowych i odwraca to, co piszesz, więc „Chłopak kazał mi tu przyjść” wraca jako „Twój chłopak kazał ci tu przyjść”. Program niczego nie rozumie, a ludzie i tak mu się zwierzają: sekretarka Weizenbauma prosi go, żeby wyszedł z pokoju, bo chce porozmawiać z programem sama. Widzenie zrozumienia w programie, który tylko dopasowuje wzorce, do dziś nazywa się efektem ELIZY. Weizenbaum jest tym tak zaniepokojony, że później pisze książkę, w której ostrzega przed oddawaniem komputerom ludzkich ocen i decyzji.',
        },
      },
      {
        year: 1974,
        icon: 'winter',
        winter: true,
        title: { en: 'The first AI winter', pl: 'Pierwsza zima AI' },
        text: {
          en: 'The promises run ahead of the results. Programs that shine on toy problems choke on real ones, because the number of possibilities explodes as a problem grows. In 1973 the Lighthill report tells the British government that AI has not met its grand goals, and research money in the UK is cut. In the United States DARPA moves its money to projects with clear practical aims, and machine translation has had little funding since a critical report in 1966. Minsky and Papert’s book Perceptrons, which shows what a single-layer network cannot learn, such as the simple XOR function, turns most researchers away from neural networks for over a decade.',
          pl: 'Obietnice wyprzedzają wyniki. Programy, które błyszczą na zabawkowych problemach, gubią się na prawdziwych, bo liczba możliwości rośnie lawinowo razem z problemem. W 1973 roku raport Lighthilla mówi brytyjskiemu rządowi, że AI nie osiągnęła swoich wielkich celów, i pieniądze na badania w Wielkiej Brytanii zostają obcięte. W USA agencja DARPA przenosi pieniądze do projektów z jasnym, praktycznym celem, a tłumaczenie maszynowe ma mało pieniędzy już od krytycznego raportu z 1966 roku. Książka Minsky’ego i Paperta „Perceptrons”, która pokazuje, czego jednowarstwowa sieć nie potrafi się nauczyć, na przykład prostej funkcji XOR, na ponad dekadę odwraca większość badaczy od sieci neuronowych.',
        },
      },
      {
        year: 1986,
        icon: 'backprop',
        title: { en: 'Backpropagation', pl: 'Propagacja wsteczna' },
        text: {
          en: 'David Rumelhart, Geoffrey Hinton and Ronald Williams publish in Nature how networks with hidden layers can learn. The network compares its answer with the right one, the error flows backwards layer by layer, and every weight is nudged a little in the direction that makes the error smaller. Paul Werbos and others had described the method before, but this paper shows what it can do: the hidden layers learn useful features on their own, and problems such as XOR stop being a wall. A few years later Yann LeCun trains a network this way to read handwritten digits, and in the 1990s such networks read the amounts on bank cheques.',
          pl: 'David Rumelhart, Geoffrey Hinton i Ronald Williams publikują w „Nature”, jak mogą się uczyć sieci z warstwami ukrytymi. Sieć porównuje swoją odpowiedź z prawidłową, błąd płynie wstecz warstwa po warstwie, a każda waga przesuwa się odrobinę w stronę, w której błąd maleje. Metodę opisali już wcześniej między innymi Paul Werbos, ale ta praca pokazuje, co potrafi: warstwy ukryte same uczą się przydatnych cech, a problemy takie jak XOR przestają być murem. Kilka lat później Yann LeCun uczy w ten sposób sieć czytać odręcznie pisane cyfry, a w latach 90. takie sieci odczytują kwoty na czekach bankowych.',
        },
      },
      {
        year: 1987,
        icon: 'winter',
        winter: true,
        title: { en: 'The second winter', pl: 'Druga zima' },
        text: {
          en: 'In the early 1980s AI is big business again. Expert systems put the knowledge of specialists into thousands of hand-written if-then rules, and one of them, XCON at Digital Equipment, configures computer orders and saves the company millions a year. But the rules are costly to write and to keep up to date, they cannot learn, and they fail on cases nobody foresaw. In 1987 the market for special AI computers, the Lisp machines, collapses, as ordinary desktop computers become cheaper and just as fast. Japan’s Fifth Generation project falls short of its goals, the money goes away, and for years researchers avoid the words “artificial intelligence”.',
          pl: 'Na początku lat 80. AI znowu jest wielkim biznesem. Systemy ekspertowe zamykają wiedzę specjalistów w tysiącach ręcznie pisanych reguł „jeśli…, to…”, a jeden z nich, XCON w firmie Digital Equipment, konfiguruje zamówienia komputerów i oszczędza firmie miliony rocznie. Reguły są jednak drogie w pisaniu i utrzymaniu, nie potrafią się uczyć i zawodzą w przypadkach, których nikt nie przewidział. W 1987 roku załamuje się rynek specjalnych komputerów do AI, maszyn Lisp, bo zwykłe komputery biurkowe stają się tańsze i równie szybkie. Japoński projekt komputerów piątej generacji nie spełnia oczekiwań, pieniądze odpływają, a badacze przez lata unikają słów „sztuczna inteligencja”.',
        },
      },
      {
        year: 1997,
        icon: 'chess',
        title: { en: 'Deep Blue beats Kasparov', pl: 'Deep Blue pokonuje Kasparowa' },
        text: {
          en: 'A year after losing to Garry Kasparov, IBM’s Deep Blue wins the rematch in New York, 3½ to 2½: the first time a computer beats a reigning world champion in a match. It does not learn the way today’s networks do. Hundreds of special chess chips search some 200 million positions a second, and its judgement of a position is tuned by hand with the help of grandmasters. Kasparov suspects human help and asks for another match, but IBM retires the machine. The lesson stays: raw computing power can beat the best human in a closed game with clear rules, and that is still far from general intelligence.',
          pl: 'Rok po porażce z Garrim Kasparowem komputer Deep Blue firmy IBM wygrywa rewanż w Nowym Jorku 3,5 do 2,5. To pierwszy raz, gdy komputer pokonuje w meczu panującego mistrza świata. Nie uczy się tak jak dzisiejsze sieci. Setki specjalnych układów szachowych przeszukują około 200 milionów pozycji na sekundę, a ocenę pozycji dostrojono ręcznie z pomocą arcymistrzów. Kasparow podejrzewa pomoc ludzi i chce kolejnego meczu, ale IBM wycofuje maszynę. Lekcja zostaje: czysta moc obliczeniowa potrafi pokonać najlepszego człowieka w zamkniętej grze z jasnymi regułami, a to wciąż daleko do ogólnej inteligencji.',
        },
      },
      {
        year: 2012,
        icon: 'image',
        title: { en: 'AlexNet and the deep learning boom', pl: 'AlexNet i boom głębokiego uczenia' },
        text: {
          en: 'ImageNet, a collection of millions of labelled photos gathered by Fei-Fei Li’s team, runs a yearly contest: learn from 1.2 million pictures in a thousand categories, then name what is in new ones. In 2012 Alex Krizhevsky, Ilya Sutskever and Geoffrey Hinton from the University of Toronto enter AlexNet, a deep network with 60 million parameters trained for about a week on two gaming graphics cards. Its five best guesses miss the right answer in 15 percent of the pictures, against 26 percent for the next team. Within a few years almost everyone switches to deep networks, and graphics cards become the engine of AI. Big data, fast hardware and deep networks start the boom that still goes on.',
          pl: 'ImageNet, zbiór milionów opisanych zdjęć zebrany przez zespół Fei-Fei Li, co roku organizuje konkurs: nauczyć się na 1,2 miliona zdjęć z tysiąca kategorii, a potem rozpoznawać, co jest na nowych. W 2012 roku Alex Krizhevsky, Ilya Sutskever i Geoffrey Hinton z Uniwersytetu w Toronto zgłaszają AlexNet, głęboką sieć z 60 milionami parametrów, trenowaną przez około tydzień na dwóch kartach graficznych do gier. Jej pięć najlepszych odpowiedzi mija się z prawdą w 15 procentach zdjęć, a u następnego zespołu w 26 procentach. W ciągu kilku lat prawie wszyscy przechodzą na głębokie sieci, a karty graficzne stają się silnikiem AI. Duże dane, szybki sprzęt i głębokie sieci zaczynają boom, który trwa do dziś.',
        },
      },
      {
        year: 2016,
        icon: 'go',
        title: { en: 'AlphaGo', pl: 'AlphaGo' },
        text: {
          en: 'In March in Seoul, DeepMind’s AlphaGo beats Lee Sedol, one of the best Go players of his time, four games to one. Go has more possible positions than there are atoms in the observable universe, so it cannot be searched the way Deep Blue searched chess, and it was long thought too intuitive for machines. AlphaGo first learned from human games, then improved by playing millions of games against itself. Its move 37 in the second game looks like a mistake to the commentators and turns out brilliant, while Lee Sedol wins the fourth game with a move the program did not expect. A year later AlphaGo Zero learns from playing itself alone and beats the old version 100 games to 0.',
          pl: 'W marcu w Seulu AlphaGo od DeepMind pokonuje Lee Sedola, jednego z najlepszych graczy go swoich czasów, cztery partie do jednej. Go ma więcej możliwych pozycji, niż jest atomów w obserwowalnym wszechświecie, więc nie da się go przeszukać tak, jak Deep Blue przeszukiwał szachy, i długo uchodziło za grę zbyt intuicyjną dla maszyn. AlphaGo najpierw uczyło się na partiach ludzi, a potem doskonaliło, grając miliony partii samo ze sobą. Jego 37. ruch w drugiej partii komentatorzy biorą za błąd, a okazuje się genialny, za to Lee Sedol wygrywa czwartą partię ruchem, którego program się nie spodziewał. Rok później AlphaGo Zero uczy się wyłącznie, grając samo ze sobą, i pokonuje poprzednią wersję 100 do 0.',
        },
      },
      {
        year: 2017,
        icon: 'attention',
        title: { en: 'The Transformer', pl: 'Transformer' },
        text: {
          en: 'Eight researchers at Google publish the paper “Attention Is All You Need”, written to improve machine translation. Earlier language networks read a sentence word by word and struggle to remember the beginning of a long text. In the Transformer every word looks at every other word at once and decides which ones matter for its meaning: this is called attention. Because all the words are processed together, training spreads well over many graphics cards, so models can grow much bigger. The next year BERT and the first GPT are built on it. The T in GPT stands for Transformer, and it becomes the base of today’s language models.',
          pl: 'Ośmioro badaczy z Google publikuje pracę „Attention Is All You Need”, napisaną, by poprawić tłumaczenie maszynowe. Wcześniejsze sieci językowe czytały zdanie słowo po słowie i z trudem pamiętały początek długiego tekstu. W Transformerze każde słowo patrzy naraz na wszystkie inne i decyduje, które są ważne dla jego znaczenia: to właśnie uwaga (attention). Ponieważ wszystkie słowa są przetwarzane razem, trening dobrze rozkłada się na wiele kart graficznych, więc modele mogą być dużo większe. Rok później powstają na nim BERT i pierwszy GPT. Litera T w GPT oznacza właśnie Transformer, a on sam staje się podstawą dzisiejszych modeli językowych.',
        },
      },
      {
        year: 2020,
        icon: 'scale',
        title: { en: 'The power of scale', pl: 'Siła skali' },
        text: {
          en: 'Researchers find that language models get better in a predictable way as they grow: more parameters, more data and more computing power lower the error along a smooth curve. OpenAI’s GPT-3, with 175 billion parameters, shows what that means. Trained on a huge amount of text from the internet and from books, it writes, translates and answers after seeing just a few examples in the prompt, without any extra training. The same year DeepMind’s AlphaFold 2 predicts the shapes of proteins almost as well as laboratory experiments, solving a problem biologists had worked on for fifty years. Its predictions later cover over 200 million proteins.',
          pl: 'Badacze odkrywają, że modele językowe poprawiają się w przewidywalny sposób, gdy rosną: więcej parametrów, danych i mocy obliczeniowej obniża błąd wzdłuż gładkiej krzywej. GPT-3 od OpenAI, ze 175 miliardami parametrów, pokazuje, co to znaczy. Wytrenowany na ogromnej ilości tekstu z internetu i książek pisze, tłumaczy i odpowiada po zobaczeniu zaledwie kilku przykładów w poleceniu, bez dodatkowego treningu. W tym samym roku AlphaFold 2 od DeepMind przewiduje kształty białek prawie tak dobrze jak eksperymenty w laboratorium i rozwiązuje problem, nad którym biolodzy pracowali od pięćdziesięciu lat. Później jego przewidywania obejmują ponad 200 milionów białek.',
        },
      },
      {
        year: 2022,
        icon: 'chat',
        title: { en: 'ChatGPT', pl: 'ChatGPT' },
        text: {
          en: 'On 30 November OpenAI opens ChatGPT, a chat built on a GPT-3.5 language model. It reaches a million users in five days and, by some estimates, a hundred million within two months, faster than any app before it. It is pleasant to talk to thanks to extra training with human feedback: people rate the model’s answers, and it learns which ones they prefer. The same year image generators such as DALL·E 2, Midjourney and Stable Diffusion turn a sentence into a picture, and GitHub Copilot suggests code right in the editor. AI enters everyday life.',
          pl: '30 listopada OpenAI udostępnia ChatGPT, czat zbudowany na modelu językowym GPT-3.5. W pięć dni zdobywa milion użytkowników, a według niektórych szacunków sto milionów w dwa miesiące, szybciej niż jakakolwiek aplikacja wcześniej. Przyjemnie się z nim rozmawia dzięki dodatkowemu treningowi z ludzką oceną: ludzie oceniają odpowiedzi modelu, a on uczy się, które wolą. W tym samym roku generatory obrazów, takie jak DALL·E 2, Midjourney i Stable Diffusion, zamieniają zdanie w obraz, a GitHub Copilot podpowiada kod prosto w edytorze. AI wchodzi do codziennego życia.',
        },
      },
      {
        year: 2023,
        icon: 'multimodal',
        title: { en: 'Models that see', pl: 'Modele, które widzą' },
        text: {
          en: 'OpenAI’s GPT-4 arrives in March, and OpenAI reports that it scores among the top tenth of test takers on a simulated bar exam. Models start to see: GPT-4 and, at the end of the year, Google’s Gemini read images as well as text, so a photo of a whiteboard or a screenshot of an error becomes something to reason about. Anthropic’s Claude stretches the context window to hundreds of pages, so a whole book or a large piece of code fits into one question. Open models such as Meta’s Llama let anyone run a language model on their own computer, and in December the European Union agrees on the AI Act, the first broad law on artificial intelligence.',
          pl: 'W marcu pojawia się GPT-4 od OpenAI; według OpenAI w symulowanym amerykańskim egzaminie adwokackim wypada wśród najlepszych 10% zdających. Modele zaczynają widzieć: GPT-4, a pod koniec roku Gemini od Google, czytają obrazy tak samo jak tekst, więc zdjęcie tablicy albo zrzut ekranu z błędem staje się czymś, o czym model może rozumować. Claude od Anthropic wydłuża okno kontekstu do setek stron, więc cała książka albo duży kawałek kodu mieści się w jednym pytaniu. Otwarte modele, takie jak Llama od Meta, pozwalają każdemu uruchomić model językowy na własnym komputerze, a w grudniu Unia Europejska uzgadnia AI Act, pierwsze szerokie prawo o sztucznej inteligencji.',
        },
      },
      {
        year: 2024,
        icon: 'reason',
        title: { en: 'Thinking before answering', pl: 'Myślenie przed odpowiedzią' },
        text: {
          en: 'In September OpenAI’s o1 opens a new kind of model: before it answers, it works through the problem step by step in a hidden chain of thought, a skill trained with reinforcement learning. Such reasoning models do much better at maths, science and code, and others soon follow. Models start to act, too: Claude learns to use a computer by looking at the screen and moving the mouse, and Anthropic publishes the Model Context Protocol, a common way to connect models to tools and data. The Nobel prizes reach AI as well: physics goes to John Hopfield and Geoffrey Hinton for neural networks, and chemistry to Demis Hassabis and John Jumper for AlphaFold, shared with David Baker for designing new proteins.',
          pl: 'We wrześniu o1 od OpenAI otwiera nowy rodzaj modeli: zanim odpowie, przechodzi przez problem krok po kroku w ukrytym toku rozumowania, czego nauczono go uczeniem ze wzmocnieniem. Takie modele rozumujące radzą sobie dużo lepiej z matematyką, zadaniami naukowymi i kodem, a wkrótce pojawiają się kolejne. Modele zaczynają też działać: Claude uczy się obsługiwać komputer, patrząc na ekran i ruszając myszką, a Anthropic publikuje Model Context Protocol, wspólny sposób łączenia modeli z narzędziami i danymi. Nagrody Nobla też trafiają do AI: z fizyki dla Johna Hopfielda i Geoffreya Hintona za sieci neuronowe, a z chemii dla Demisa Hassabisa i Johna Jumpera za AlphaFold, razem z Davidem Bakerem za projektowanie nowych białek.',
        },
      },
      {
        year: 2025,
        icon: 'agent',
        title: { en: 'Agents at work', pl: 'Agenci w pracy' },
        text: {
          en: 'AI moves from answering questions to doing tasks. Coding agents work in the terminal and the editor: they read a project, write and run code and tests, and fix what fails. Browser agents click through websites to fill in forms and book things, and the Model Context Protocol, taken up by OpenAI and Google as well, becomes a common plug between agents and tools. Open reasoning models such as DeepSeek-R1 show that a strong model can be built for less. The research group METR measures that the length of tasks AI agents can finish on their own has been doubling about every seven months. For testers this means new work: guiding agents, checking what they do and testing AI systems themselves.',
          pl: 'AI przechodzi od odpowiadania na pytania do wykonywania zadań. Agenci programistyczni pracują w terminalu i w edytorze: czytają projekt, piszą i uruchamiają kod oraz testy i poprawiają to, co nie przechodzi. Agenci w przeglądarce klikają po stronach, wypełniają formularze i rezerwują, a Model Context Protocol, przyjęty też przez OpenAI i Google, staje się wspólną wtyczką między agentami a narzędziami. Otwarte modele rozumujące, takie jak DeepSeek-R1, pokazują, że mocny model da się zbudować taniej. Grupa badawcza METR mierzy, że długość zadań, które agenci AI kończą samodzielnie, podwaja się mniej więcej co siedem miesięcy. Dla testerów to nowa praca: prowadzenie agentów, sprawdzanie tego, co robią, i testowanie samych systemów AI.',
        },
      },
    ] satisfies AiEvent[],
  },

  basics: {
    id: 'how-it-works',
    title: { en: 'How it works', pl: 'Jak to działa' },
    lead: {
      en: 'Behind the words artificial intelligence there is today mostly one idea: a network of very simple units that learns from examples instead of following rules written by a programmer.',
      pl: 'Za słowami sztuczna inteligencja stoi dziś głównie jeden pomysł: sieć bardzo prostych jednostek, która uczy się na przykładach, zamiast wykonywać reguły napisane przez programistę.',
    },
    steps: [
      {
        title: { en: 'Neuron', pl: 'Neuron' },
        text: {
          en: 'An artificial neuron is a tiny calculator. It multiplies every input by a weight, adds them up with a bias and passes the sum through an activation function: the bigger the sum, the stronger its signal.',
          pl: 'Sztuczny neuron to malutki kalkulator. Mnoży każde wejście przez wagę, sumuje je razem z progiem i przepuszcza sumę przez funkcję aktywacji: im większa suma, tym silniejszy sygnał.',
        },
      },
      {
        title: { en: 'Network', pl: 'Sieć' },
        text: {
          en: 'A neural network is many neurons in layers. The input layer takes the data, hidden layers find patterns in it and the output layer gives the answer. Its knowledge lives in the weights: millions of numbers, or billions in large models.',
          pl: 'Sieć neuronowa to wiele neuronów ułożonych w warstwy. Warstwa wejściowa przyjmuje dane, warstwy ukryte szukają w nich wzorców, a warstwa wyjściowa daje odpowiedź. Jej wiedza mieszka w wagach: milionach liczb, a w dużych modelach miliardach.',
        },
      },
      {
        title: { en: 'Learning', pl: 'Uczenie' },
        text: {
          en: 'A network learns from examples. It gives an answer, the loss measures how far the answer is from the right one, and backpropagation works out how much every weight is to blame. Then every weight moves a little, millions of times over.',
          pl: 'Sieć uczy się na przykładach. Daje odpowiedź, funkcja straty mierzy, jak daleko ta odpowiedź jest od prawidłowej, a propagacja wsteczna liczy, ile winy ponosi każda waga. Potem każda waga przesuwa się odrobinę i tak miliony razy.',
        },
      },
    ] satisfies AiCard[],
    playground: {
      title: { en: 'Try a network', pl: 'Wypróbuj sieć' },
      text: {
        en: 'A small network that guesses whether a failing test points at a real bug or at a flaky test. Change its inputs and watch the signal flow through the layers: the brighter a connection, the more it adds to the answer.',
        pl: 'Mała sieć, która zgaduje, czy padający test wskazuje na prawdziwy błąd, czy na niestabilny test. Zmieniaj jej wejścia i patrz, jak sygnał płynie przez warstwy: im jaśniejsze połączenie, tym więcej dokłada do odpowiedzi.',
      },
      inputs: [
        { en: 'Fails on every run', pl: 'Pada przy każdym uruchomieniu' },
        { en: 'The code changed recently', pl: 'Kod niedawno się zmienił' },
        { en: 'Fails only under load', pl: 'Pada tylko pod obciążeniem' },
      ],
      outputs: [
        { en: 'Real bug', pl: 'Prawdziwy błąd' },
        { en: 'Flaky test', pl: 'Niestabilny test' },
      ],
      answer: { en: 'The network’s answer', pl: 'Odpowiedź sieci' },
      note: {
        en: 'Here the weights are set by hand. A real network finds them by itself, learning from thousands of examples.',
        pl: 'Tutaj wagi są ustawione ręcznie. Prawdziwa sieć znajduje je sama, ucząc się na tysiącach przykładów.',
      },
    },
  },

  language: {
    id: 'language-models',
    title: { en: 'How a language model writes', pl: 'Jak pisze model językowy' },
    lead: {
      en: 'A large language model does one thing: given a text, it predicts what comes next. Repeated word after word, this one skill writes answers, code and poems.',
      pl: 'Duży model językowy robi jedną rzecz: patrzy na tekst i przewiduje, co będzie dalej. Powtarzana słowo po słowie, ta jedna umiejętność pisze odpowiedzi, kod i wiersze.',
    },
    steps: [
      {
        title: { en: 'Tokens', pl: 'Tokeny' },
        text: {
          en: 'A token is a piece of text: a word, part of a word or a punctuation mark. The model does not see letters, only the numbers of its tokens, and a large model knows about a hundred thousand of them.',
          pl: 'Token to kawałek tekstu: słowo, część słowa albo znak interpunkcyjny. Model nie widzi liter, tylko numery tokenów, a duży model zna ich około stu tysięcy.',
        },
      },
      {
        title: { en: 'Embeddings', pl: 'Embeddingi' },
        text: {
          en: 'An embedding is a list of numbers that stands for a token: a point in a space of meanings. Words that mean similar things land close to each other, so a cat is near a dog and far from a test.',
          pl: 'Embedding to lista liczb, która zastępuje token: punkt w przestrzeni znaczeń. Słowa o podobnym znaczeniu lądują blisko siebie, więc kot jest blisko psa, a daleko od testu.',
        },
      },
      {
        title: { en: 'Attention', pl: 'Uwaga' },
        text: {
          en: 'Attention lets every token look at all the others and decide which of them matter. In the words a bank by the river, the bank takes its meaning from the river. The Transformer is a network built from many layers of attention.',
          pl: 'Uwaga pozwala każdemu tokenowi spojrzeć na wszystkie inne i zdecydować, które są ważne. W słowach zamek w drzwiach zamek bierze znaczenie od drzwi. Transformer to sieć zbudowana z wielu warstw uwagi.',
        },
      },
      {
        title: { en: 'The next token', pl: 'Kolejny token' },
        text: {
          en: 'At the end the model gives a probability to every token it knows. One of the likely ones is picked and added to the text, and everything runs again, token after token. The temperature decides how boldly it picks.',
          pl: 'Na końcu model daje prawdopodobieństwo każdemu tokenowi, który zna. Jeden z prawdopodobnych zostaje wybrany i dopisany do tekstu, a wszystko rusza od nowa, token po tokenie. Temperatura decyduje, jak śmiało model wybiera.',
        },
      },
      {
        title: { en: 'Training', pl: 'Trening' },
        text: {
          en: 'First the model reads a huge amount of text and learns to predict the next token. Then it learns to follow instructions and to be helpful and safe, partly from the ratings of people.',
          pl: 'Najpierw model czyta ogromną ilość tekstu i uczy się przewidywać kolejny token. Potem uczy się wykonywać polecenia i być pomocny i bezpieczny, częściowo dzięki ocenom ludzi.',
        },
      },
    ] satisfies AiCard[],
    tokens: {
      title: { en: 'Cut a sentence into tokens', pl: 'Potnij zdanie na tokeny' },
      label: { en: 'Your sentence', pl: 'Twoje zdanie' },
      sample: { en: 'Agents test the login page automatically.', pl: 'Agenci automatycznie testują stronę logowania.' },
      count: { en: 'tokens', pl: 'tokenów' },
      vectors: { en: 'Each token becomes a vector (here 8 numbers, in large models thousands)', pl: 'Każdy token staje się wektorem (tu 8 liczb, w dużych modelach tysiące)' },
      map: { en: 'Map of meanings', pl: 'Mapa znaczeń' },
      mapNote: {
        en: 'Words from your sentence that the map knows light up. Similar words sit together: animals, testing, AI, the web, feelings.',
        pl: 'Słowa z Twojego zdania, które mapa zna, zapalają się. Podobne słowa leżą razem: zwierzęta, testowanie, AI, strony, uczucia.',
      },
      note: {
        en: 'The tokenizer here learned its pieces from the text of this page in a fraction of a second. Real models learn theirs from far more text; the vectors here only illustrate the idea.',
        pl: 'Tokenizer tutaj nauczył się swoich kawałków z tekstu tej strony w ułamku sekundy. Prawdziwe modele uczą się ich z dużo większej ilości tekstu; wektory tutaj tylko ilustrują pomysł.',
      },
    },
  },

  model: {
    id: 'mini-model',
    title: { en: 'Train a mini model', pl: 'Wytrenuj mini model' },
    lead: {
      en: 'A real neural network, tiny on purpose, that learns in your browser from the text of this page. It knows nothing else: it only learns which word tends to follow the ones before it. Nothing leaves your browser and nothing costs a thing.',
      pl: 'Prawdziwa sieć neuronowa, celowo malutka, która uczy się w Twojej przeglądarce z tekstu tej strony. Nie wie nic więcej: uczy się tylko, jakie słowo zwykle idzie po poprzednich. Nic nie opuszcza Twojej przeglądarki i nic nie kosztuje.',
    },
    train: { en: 'Train the model', pl: 'Ucz model' },
    retrain: { en: 'Train again', pl: 'Ucz od nowa' },
    training: { en: 'Learning…', pl: 'Uczy się…' },
    trained: { en: 'Trained', pl: 'Wytrenowany' },
    idle: { en: 'Not trained yet', pl: 'Jeszcze niewytrenowany' },
    loss: { en: 'Loss (how wrong it is)', pl: 'Strata (jak bardzo się myli)' },
    step: { en: 'step', pl: 'krok' },
    samples: { en: 'What it writes while it learns', pl: 'Co pisze w trakcie nauki' },
    chat: { en: 'Chat with the mini model', pl: 'Rozmowa z mini modelem' },
    placeholder: { en: 'Ask, e.g. What is an agent?', pl: 'Zapytaj, np. Czym jest agent?' },
    send: { en: 'Send', pl: 'Wyślij' },
    temperature: { en: 'Temperature (boldness)', pl: 'Temperatura (śmiałość)' },
    candidates: { en: 'Words it weighed for', pl: 'Słowa, które rozważał przy' },
    hello: {
      en: 'I have read this page and nothing else. Ask me what an agent, a token or a neural network is, or start a sentence and I will go on with it.',
      pl: 'Znam tylko tę stronę i nic więcej. Zapytaj, czym jest agent, token albo sieć neuronowa, albo zacznij zdanie, a dokończę je.',
    },
    needsTraining: { en: 'Train the model first: it knows nothing yet.', pl: 'Najpierw naucz model: jeszcze nic nie wie.' },
    suggestions: {
      en: ['What is an agent?', 'What is a token?', 'A neural network', 'The Transformer'],
      pl: ['Czym jest agent?', 'Czym jest token?', 'Sieć neuronowa', 'Transformer'],
    } satisfies LList,
    honest: {
      en: 'This is not ChatGPT. It has tens of thousands of parameters and learns in seconds from one page; large models have hundreds of billions and learn from a large part of the internet. The idea is the same: predict the next word. A question is first turned into the start of a sentence (What is an agent? becomes An agent), then the model goes on with it.',
      pl: 'To nie jest ChatGPT. Ma dziesiątki tysięcy parametrów i uczy się w kilka sekund z jednej strony; duże modele mają setki miliardów i uczą się z dużej części internetu. Pomysł jest ten sam: przewidzieć kolejne słowo. Pytanie najpierw zmienia się w początek zdania (Czym jest agent? staje się Agent), a potem model je kontynuuje.',
    },
    layers: {
      en: 'Its layers: the last three words as embeddings, one hidden layer, and a probability for every word of its vocabulary.',
      pl: 'Jego warstwy: trzy ostatnie słowa jako embeddingi, jedna warstwa ukryta i prawdopodobieństwo dla każdego słowa ze słownika.',
    },
    vocabulary: { en: 'words in its vocabulary', pl: 'słów w słowniku' },
    params: { en: 'parameters', pl: 'parametrów' },
  },

  growth: {
    id: 'growth',
    title: { en: 'Where it is going', pl: 'Dokąd to zmierza' },
    lead: {
      en: 'The progress came from three things growing together: data, computing power and the size of models. Today AI grows in several directions at once.',
      pl: 'Postęp przyszedł z trzech rzeczy rosnących razem: danych, mocy obliczeniowej i rozmiaru modeli. Dziś AI rośnie w kilku kierunkach naraz.',
    },
    cards: [
      {
        title: { en: 'Scale', pl: 'Skala' },
        text: {
          en: 'More data, more computing power and more parameters make models better in a surprisingly predictable way. That is why the largest models are trained on thousands of graphics cards.',
          pl: 'Więcej danych, więcej mocy obliczeniowej i więcej parametrów poprawiają modele w zaskakująco przewidywalny sposób. Dlatego największe modele trenuje się na tysiącach kart graficznych.',
        },
      },
      {
        title: { en: 'Many senses', pl: 'Wiele zmysłów' },
        text: {
          en: 'Multimodal models read and write not only text but also images, sound and video, in one conversation.',
          pl: 'Modele multimodalne czytają i tworzą nie tylko tekst, ale też obrazy, dźwięk i wideo, w jednej rozmowie.',
        },
      },
      {
        title: { en: 'Thinking first', pl: 'Najpierw myślenie' },
        text: {
          en: 'Reasoning models first work out a plan and check their steps, then answer. They are better at mathematics, code and logic.',
          pl: 'Modele rozumujące najpierw układają plan i sprawdzają swoje kroki, a dopiero potem odpowiadają. Lepiej radzą sobie z matematyką, kodem i logiką.',
        },
      },
      {
        title: { en: 'Tools and agents', pl: 'Narzędzia i agenci' },
        text: {
          en: 'Models call tools: search, a calculator, a code runner, a browser. In a loop of such steps they become agents that finish whole tasks.',
          pl: 'Modele wywołują narzędzia: wyszukiwarkę, kalkulator, uruchamianie kodu, przeglądarkę. W pętli takich kroków stają się agentami, którzy kończą całe zadania.',
        },
      },
      {
        title: { en: 'Small and local', pl: 'Małe i lokalne' },
        text: {
          en: 'Smaller models run on laptops and phones: cheaper, faster and private, because the data never leaves the device.',
          pl: 'Mniejsze modele działają na laptopach i telefonach: taniej, szybciej i prywatnie, bo dane nie opuszczają urządzenia.',
        },
      },
      {
        title: { en: 'Limits and risks', pl: 'Granice i ryzyka' },
        tag: { en: 'why testing matters', pl: 'dlatego testowanie' },
        text: {
          en: 'A model can be confidently wrong (a hallucination), repeat the biases of its data, or follow instructions hidden in a page or a file (a prompt injection). That is why AI needs testing and people who check it.',
          pl: 'Model potrafi mylić się z pełnym przekonaniem (halucynacja), powtarzać uprzedzenia swoich danych albo wykonać polecenia ukryte na stronie czy w pliku (prompt injection). Dlatego AI potrzebuje testów i ludzi, którzy ją sprawdzają.',
        },
      },
    ] satisfies AiCard[],
  },

  agents: {
    id: 'agents',
    title: { en: 'AI agents', pl: 'Agenci AI' },
    lead: {
      en: 'An agent is a language model with tools and a goal. Instead of one answer, it works in a loop: it plans, acts, looks at the result and decides what to do next, until the task is done.',
      pl: 'Agent to model językowy z narzędziami i celem. Zamiast jednej odpowiedzi pracuje w pętli: planuje, działa, patrzy na wynik i decyduje, co dalej, aż zadanie będzie zrobione.',
    },
    list: {
      en: [
        'Tools: reading and editing files, running commands and tests, searching, clicking in a browser.',
        'Memory: notes and the results of earlier steps, so the agent knows where it is.',
        'The loop: plan, act, observe, decide, and again, until the goal is reached.',
        'Guardrails: limited permissions, a sandbox and a person who approves risky steps.',
        'Teams: several agents can work together, one writes the code and another reviews it.',
        'Standards such as the Model Context Protocol connect agents to tools and data.',
      ],
      pl: [
        'Narzędzia: czytanie i edycja plików, uruchamianie poleceń i testów, wyszukiwanie, klikanie w przeglądarce.',
        'Pamięć: notatki i wyniki wcześniejszych kroków, żeby agent wiedział, gdzie jest.',
        'Pętla: planuj, działaj, obserwuj, oceń i od nowa, aż cel zostanie osiągnięty.',
        'Zabezpieczenia: ograniczone uprawnienia, piaskownica i człowiek, który zatwierdza ryzykowne kroki.',
        'Zespoły: kilku agentów może pracować razem, jeden pisze kod, a drugi go sprawdza.',
        'Standardy, takie jak Model Context Protocol, łączą agentów z narzędziami i danymi.',
      ],
    } satisfies LList,
    loop: {
      title: { en: 'An agent at work', pl: 'Agent przy pracy' },
      goal: { en: 'Goal: the login test fails on CI. Fix it.', pl: 'Cel: test logowania pada na CI. Napraw go.' },
      stations: {
        plan: { en: 'Plan', pl: 'Planuj' },
        act: { en: 'Act', pl: 'Działaj' },
        observe: { en: 'Observe', pl: 'Obserwuj' },
        decide: { en: 'Decide', pl: 'Oceń' },
      },
      replay: { en: 'Run it again', pl: 'Uruchom ponownie' },
      done: { en: 'Task done', pl: 'Zadanie zrobione' },
      lines: [
        { station: 'plan', text: { en: 'Run the failing test and read the error.', pl: 'Uruchomię padający test i przeczytam błąd.' } },
        { station: 'act', tool: true, text: same('run_tests("test_login")') },
        { station: 'observe', text: { en: 'TimeoutError: no button named “Sign in”.', pl: 'TimeoutError: brak przycisku „Zaloguj się”.' } },
        { station: 'decide', text: { en: 'The button may have a new label. Look at the page.', pl: 'Przycisk ma chyba nową nazwę. Sprawdzę stronę.' } },
        { station: 'act', tool: true, text: same('open_page("/login")') },
        { station: 'observe', text: { en: 'The button now reads “Log in”.', pl: 'Przycisk ma teraz napis „Zaloguj”.' } },
        { station: 'plan', text: { en: 'Update the locator in the page object.', pl: 'Poprawię lokator w klasie strony.' } },
        { station: 'act', tool: true, text: same('edit_file("pages/login_page.py")') },
        { station: 'act', tool: true, text: same('run_tests("test_login")') },
        { station: 'observe', text: { en: '1 passed in 3.1 s.', pl: '1 passed in 3.1 s.' } },
        { station: 'decide', text: { en: 'Done. The change goes to a person for review.', pl: 'Gotowe. Zmiana trafia do człowieka do przeglądu.' } },
      ] satisfies AgentLine[],
    },
  },

  testing: {
    id: 'ai-in-testing',
    title: { en: 'AI in testing', pl: 'AI w testowaniu' },
    lead: {
      en: 'Two new roles grow out of quality assurance: testing systems built on AI, and testing with AI agents as teammates.',
      pl: 'Z zapewniania jakości wyrastają dwie nowe role: testowanie systemów zbudowanych na AI i testowanie z agentami AI w zespole.',
    },
    groups: [
      {
        title: { en: 'AI QA: testing AI', pl: 'AI QA: testowanie AI' },
        text: {
          en: 'An AI QA engineer tests products that have a model inside: a chat, a search, an assistant.',
          pl: 'AI QA engineer testuje produkty, które mają w środku model: czat, wyszukiwarkę, asystenta.',
        },
        cards: [
          {
            title: { en: 'Evals', pl: 'Ewaluacje' },
            text: {
              en: 'Sets of questions with the properties a good answer must have, scored automatically or by another model and run like regression tests.',
              pl: 'Zestawy pytań z cechami, które musi mieć dobra odpowiedź, oceniane automatycznie albo przez inny model i uruchamiane jak testy regresji.',
            },
          },
          {
            title: { en: 'Never the same twice', pl: 'Nigdy tak samo' },
            text: {
              en: 'A model rarely answers the same way twice, so tests check properties and ranges instead of exact text, and run many times.',
              pl: 'Model rzadko odpowiada dwa razy tak samo, więc testy sprawdzają cechy i zakresy zamiast dokładnego tekstu i uruchamia się je wiele razy.',
            },
          },
          {
            title: { en: 'Facts and hallucinations', pl: 'Fakty i halucynacje' },
            text: {
              en: 'Checking answers against sources, and checking that the model says it does not know instead of making something up.',
              pl: 'Sprawdzanie odpowiedzi ze źródłami i tego, czy model mówi, że nie wie, zamiast coś wymyślać.',
            },
          },
          {
            title: { en: 'Safety and security', pl: 'Bezpieczeństwo' },
            tag: { en: 'where AI meets security', pl: 'tu AI spotyka security' },
            text: {
              en: 'Jailbreaks, prompt injection and data leaks: attacks on AI are a new field of security testing.',
              pl: 'Jailbreaki, prompt injection i wycieki danych: ataki na AI to nowa dziedzina testów bezpieczeństwa.',
            },
          },
        ] satisfies AiCard[],
      },
      {
        title: { en: 'Agentic QA: testing with agents', pl: 'Agentic QA: testowanie z agentami' },
        text: {
          en: 'An agentic QA engineer works with AI agents that do the legwork, and decides what they do and what gets merged.',
          pl: 'Agentic QA engineer pracuje z agentami AI, którzy wykonują żmudną część pracy, i decyduje, co robią i co trafia do kodu.',
        },
        cards: [
          {
            title: { en: 'Tests from requirements', pl: 'Testy z wymagań' },
            text: {
              en: 'Agents draft test cases and automated tests from user stories; the tester reviews and improves them.',
              pl: 'Agenci szkicują przypadki testowe i testy automatyczne z historyjek użytkownika; tester je przegląda i poprawia.',
            },
          },
          {
            title: { en: 'Exploration', pl: 'Eksploracja' },
            text: {
              en: 'An agent clicks through an application like an exploratory tester and reports what looks wrong.',
              pl: 'Agent klika po aplikacji jak tester eksploracyjny i zgłasza, co wygląda źle.',
            },
          },
          {
            title: { en: 'Maintenance and triage', pl: 'Utrzymanie i analiza' },
            text: {
              en: 'Agents repair broken locators, read logs of failed runs, group the failures and suggest their causes.',
              pl: 'Agenci naprawiają zepsute lokatory, czytają logi nieudanych przebiegów, grupują błędy i podpowiadają ich przyczyny.',
            },
          },
          {
            title: { en: 'Testing the agents', pl: 'Testowanie agentów' },
            text: {
              en: 'Do they use their tools correctly, stay within their permissions and stop when they should? Agents need tests too.',
              pl: 'Czy poprawnie używają narzędzi, trzymają się uprawnień i zatrzymują się, kiedy trzeba? Agenci też potrzebują testów.',
            },
          },
        ] satisfies AiCard[],
      },
    ],
  },

  glossary: {
    id: 'glossary',
    title: { en: 'Glossary', pl: 'Słowniczek' },
    terms: [
      {
        term: { en: 'Artificial intelligence', pl: 'Sztuczna inteligencja' },
        text: {
          en: 'Artificial intelligence is the field of building machines that do what needs intelligence: seeing, understanding language, planning, learning.',
          pl: 'Sztuczna inteligencja to dziedzina budowania maszyn, które robią to, co wymaga inteligencji: widzą, rozumieją język, planują, uczą się.',
        },
      },
      {
        term: { en: 'Machine learning', pl: 'Uczenie maszynowe' },
        text: {
          en: 'Machine learning is a way to build AI in which the machine learns rules from data instead of being given them.',
          pl: 'Uczenie maszynowe to sposób budowania AI, w którym maszyna sama uczy się reguł z danych, zamiast je dostać.',
        },
      },
      {
        term: { en: 'Neural network', pl: 'Sieć neuronowa' },
        text: {
          en: 'A neural network is a model made of layers of artificial neurons connected by weights, which learns by changing those weights.',
          pl: 'Sieć neuronowa to model zbudowany z warstw sztucznych neuronów połączonych wagami, który uczy się, zmieniając te wagi.',
        },
      },
      {
        term: { en: 'Language model', pl: 'Model językowy' },
        text: {
          en: 'A language model is a network that predicts the next token of a text; a large language model has billions of parameters.',
          pl: 'Model językowy to sieć, która przewiduje kolejny token tekstu; duży model językowy ma miliardy parametrów.',
        },
      },
      {
        term: { en: 'Token', pl: 'Token' },
        text: {
          en: 'A token is the piece of text a model reads and writes: a word, part of a word or a sign.',
          pl: 'Token to kawałek tekstu, który model czyta i pisze: słowo, część słowa albo znak.',
        },
      },
      {
        term: { en: 'Transformer', pl: 'Transformer' },
        text: {
          en: 'The Transformer is the design of network behind today’s language models, built on attention.',
          pl: 'Transformer to budowa sieci, na której stoją dzisiejsze modele językowe, oparta na uwadze.',
        },
      },
      {
        term: { en: 'Prompt', pl: 'Prompt' },
        text: {
          en: 'A prompt is the text you give a model: a question, an instruction or an example.',
          pl: 'Prompt to tekst, który dajesz modelowi: pytanie, polecenie albo przykład.',
        },
      },
      {
        term: { en: 'Hallucination', pl: 'Halucynacja' },
        text: {
          en: 'A hallucination is an answer that sounds right but is made up.',
          pl: 'Halucynacja to odpowiedź, która brzmi dobrze, ale jest zmyślona.',
        },
      },
      {
        term: { en: 'Agent', pl: 'Agent' },
        text: {
          en: 'An agent is a language model with tools and a goal, which works in a loop until the task is done.',
          pl: 'Agent to model językowy z narzędziami i celem, który pracuje w pętli, aż zadanie będzie zrobione.',
        },
      },
      {
        term: { en: 'Eval', pl: 'Ewaluacja' },
        text: {
          en: 'An eval is a test for a model: a set of tasks and a way to score its answers.',
          pl: 'Ewaluacja to test dla modelu: zestaw zadań i sposób oceniania odpowiedzi.',
        },
      },
    ] satisfies AiTerm[],
  },

  noscript: {
    en: 'The animations, the network to try, the tokenizer, the mini model and the agent need JavaScript. Everything you can read is here without it.',
    pl: 'Animacje, sieć do wypróbowania, tokenizer, mini model i agent potrzebują JavaScriptu. Wszystko, co da się przeczytać, jest tu i bez niego.',
  },
};
