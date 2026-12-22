const VOWEL = /^[aeiouàâäéèêëîïôöùûü]/i;

/** « de Bob », « d’Ana ». */
export const de = (name: string) => (VOWEL.test(name) ? `d’${name}` : `de ${name}`);

/** « que Bob », « qu’Ana ». */
export const que = (name: string) => (VOWEL.test(name) ? `qu’${name}` : `que ${name}`);
