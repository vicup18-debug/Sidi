export function ChoiceRadio({ selected }: { selected: boolean }) {
  return <span className={`choice-radio ${selected ? 'selected' : ''}`} />
}
