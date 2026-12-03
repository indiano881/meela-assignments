// Content of the intake form: data only, no UI.
// To change the topics, categories or options, edit this file; form.tsx never changes.

export const TOTAL_STEPS = 3;
export const MAX_TOPICS = 5;

// Keys used when the answers are saved (answers.question_key in the database).
export const KEYS = {
  helpWith: 'help_with', // JSON array of topic labels
  age: 'age',
  gender: 'gender',
} as const;

export type CategoryId =
  | 'mental'
  | 'relationships'
  | 'family'
  | 'trauma'
  | 'aging'
  | 'identity';

export const categories: { id: CategoryId; label: string }[] = [
  { id: 'mental', label: 'Mental health' },
  { id: 'relationships', label: 'Relationships' },
  { id: 'family', label: 'Parenting & family' },
  { id: 'trauma', label: 'Violence & trauma' },
  { id: 'aging', label: 'Aging & life changes' },
  { id: 'identity', label: 'Identity & body' },
];

export const topics: { label: string; categories: CategoryId[] }[] = [
  { label: 'ADHD/ADD', categories: ['mental'] },
  { label: 'Abortion', categories: ['family'] },
  { label: 'Addiction (experienced yourself)', categories: ['mental'] },
  { label: 'Addiction (others)', categories: ['relationships', 'family'] },
  { label: 'Adoption', categories: ['family'] },
  { label: 'Aging', categories: ['aging'] },
  { label: 'Anger', categories: ['mental'] },
  { label: 'Anxiety', categories: ['mental'] },
  { label: 'Arranged marriages', categories: ['relationships'] },
  { label: 'Attachment disorder', categories: ['relationships', 'mental'] },
  { label: 'Autism', categories: ['mental'] },
  { label: 'Bipolar disorder', categories: ['mental'] },
  { label: 'Body image', categories: ['identity'] },
  { label: 'Bullying', categories: ['trauma'] },
  { label: 'Burnout', categories: ['mental'] },
  { label: 'Career changes', categories: ['aging'] },
  { label: 'Chronic illness', categories: ['identity'] },
  { label: 'Chronic pain', categories: ['identity'] },
  { label: 'Codependency', categories: ['relationships'] },
  { label: 'Cultural identity', categories: ['identity'] },
  { label: 'Depression', categories: ['mental'] },
  { label: 'Divorce or separation', categories: ['relationships', 'family'] },
  { label: 'Domestic violence', categories: ['trauma', 'relationships'] },
  { label: 'Eating disorders', categories: ['mental', 'identity'] },
  { label: 'Emotional abuse', categories: ['trauma'] },
  { label: 'Fertility issues', categories: ['family', 'identity'] },
  { label: 'Gender identity', categories: ['identity'] },
  { label: 'Grief and loss', categories: ['aging'] },
  { label: 'Honour-related violence', categories: ['trauma', 'family'] },
  { label: 'Infidelity', categories: ['relationships'] },
  { label: 'Loneliness', categories: ['relationships', 'aging'] },
  { label: 'Low self-esteem', categories: ['mental', 'identity'] },
  { label: 'Menopause', categories: ['aging', 'identity'] },
  { label: 'Migration and integration', categories: ['aging', 'identity'] },
  { label: 'OCD', categories: ['mental'] },
  { label: 'Panic attacks', categories: ['mental'] },
  { label: 'Parenting', categories: ['family'] },
  { label: 'Perinatal and postpartum depression', categories: ['family', 'mental'] },
  { label: 'Personality disorders', categories: ['mental'] },
  { label: 'Phobias', categories: ['mental'] },
  { label: 'PTSD', categories: ['trauma'] },
  { label: 'Relationship problems', categories: ['relationships'] },
  { label: 'Retirement', categories: ['aging'] },
  { label: 'Self-harm', categories: ['mental'] },
  { label: 'Sexual abuse', categories: ['trauma'] },
  { label: 'Sexual orientation', categories: ['identity'] },
  { label: 'Sleep problems', categories: ['mental'] },
  { label: 'Stress', categories: ['mental'] },
  { label: 'Suicidal thoughts', categories: ['mental'] },
  { label: 'Work-related stress', categories: ['mental'] },
];

export const ageOptions = ['18–24', '25–34', '35–49', '50+'];
export const genderOptions = ['Woman', 'Man', 'No preference'];
