import { Check } from 'lucide-react'

const stages = ['Order placed', 'Being prepared', 'Packed', 'Handed to rider', 'On the way', 'Delivered']

export function OrderProgress({ currentStage, detailed = false, details: suppliedDetails }: { currentStage: number; detailed?: boolean; details?: string[] }) {
  const details = suppliedDetails ?? (detailed ? ['', '', '', '', '', ''] : ['Just now', 'Our team is picking your items', '', '', '', ''])

  return (
    <ol className="order-progress-list">
      {stages.map((stage, index) => {
        const complete = index < currentStage
        const active = index === currentStage
        return (
          <li className={`${complete ? 'complete' : ''} ${active ? 'active' : ''}`} key={stage}>
            <span className="progress-marker">{complete && <Check />}</span>
            <div><strong>{stage}</strong>{details[index] && <small>{details[index]}</small>}</div>
          </li>
        )
      })}
    </ol>
  )
}
