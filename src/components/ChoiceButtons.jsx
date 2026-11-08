import './ChoiceButtons.css'

const CHOICE_LABELS = ['A', 'B', 'C', 'D']

export default function ChoiceButtons({ choices, onChoose, disabled = false }) {
  if (!choices || choices.length === 0) return null

  return (
    <div className={`choice-buttons choice-buttons--${choices.length}`}>
      {choices.map((choice, i) => (
        <button
          key={choice.id}
          className="choice-btn"
          onClick={() => !disabled && onChoose(choice)}
          disabled={disabled}
        >
          <span className="choice-btn__label">{CHOICE_LABELS[i]}.</span>
          <span className="choice-btn__text">{choice.text}</span>
        </button>
      ))}
    </div>
  )
}
