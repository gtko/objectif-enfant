/** La petite mission de la rue témoin : aider le boulanger à compter, puis livrer le pain. Règles pures, sans affichage. */
export type Step = "count" | "deliver" | "done";
export interface Sum { a: number; b: number }
export interface Story { step: Step; sum: Sum }
export interface Choice { label: string; right: boolean }
export interface Line { who: string; text: string; /** Réponses possibles d'une énigme. */ choices?: readonly Choice[] }

export const START: Story = { step: "count", sum: { a: 7, b: 5 } };
export const GOALS: Readonly<Record<Step, string>> = {
  count: "Entre dans la boulangerie et parle à Maître Froment",
  deliver: "Apporte le pain à Capucine, au marché de fruits",
  done: "Mission réussie ! Promène-toi, parle aux habitants",
};
export const NAMES: Readonly<Record<string, string>> = { baker: "Maître Froment", seller: "Capucine", smith: "Aldric le forgeron", walker: "Dame Isaure", child: "Petit Colin" };

/** Trois réponses proches, rangées par ordre croissant pour ne pas trahir la bonne. */
export function choicesFor({ a, b }: Sum): Choice[] {
  const total = a + b, first = total - (total % 3);
  return [first, first + 1, first + 2].map((n) => ({ label: String(n), right: n === total }));
}

const SMALL_TALK: Readonly<Record<string, string>> = {
  baker: "Le four est bien chaud. Reviens demain, il y aura d'autres fournées à compter !",
  seller: "Pommes croquantes, carottes du potager ! Tout vient de la ferme, ce matin.",
  smith: "Attention, l'enclume est chaude ! Un jour, je te forgerai une épée.",
  walker: "Quelle belle fin d'après-midi. Tu as vu la fontaine, au bout de la rue ?",
  child: "On joue à chat autour de la fontaine ? Tu ne m'attraperas pas !",
};

export function talk(story: Story, who: string): { story: Story; line: Line } {
  const name = NAMES[who] ?? who;
  if (who === "baker" && story.step === "count") {
    const { a, b } = story.sum;
    return { story, line: { who: name, text: `Aide-moi à compter ! J'ai ${a} pains sur l'étagère et ${b} pains qui sortent du four. Combien de pains en tout ?`, choices: choicesFor(story.sum) } };
  }
  if (who === "baker" && story.step === "deliver") return { story, line: { who: name, text: "Capucine attend son pain. Son étal est juste en face, avec les pommes." } };
  if (who === "seller" && story.step === "deliver") return { story: { ...story, step: "done" }, line: { who: name, text: "Oh, du pain tout chaud ! Merci, tu es le meilleur livreur de la ville." } };
  return { story, line: { who: name, text: SMALL_TALK[who] ?? "Bonjour !" } };
}

export function answer(story: Story, choice: Choice): { story: Story; line: Line } {
  const who = NAMES.baker ?? "";
  if (story.step !== "count") return { story, line: { who, text: SMALL_TALK.baker ?? "" } };
  if (!choice.right) return { story, line: { who, text: `Presque ! Pars de ${story.sum.a}, puis compte ${story.sum.b} de plus sur tes doigts.`, choices: choicesFor(story.sum) } };
  return { story: { ...story, step: "deliver" }, line: { who, text: `${choice.label}, c'est ça ! Bravo. Prends ce pain et apporte-le à Capucine, juste en face.` } };
}
