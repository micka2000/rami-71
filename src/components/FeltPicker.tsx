import { useId } from 'react';
import { FELTS, setFelt, useFelt } from '../felt';

/** Choix de la couleur du tapis. */
export function FeltPicker() {
  const felt = useFelt();
  const name = useId();
  return (
    <fieldset className="felt-picker">
      <legend className="label">Ton tapis</legend>
      <div className="felt-picker__list">
        {FELTS.map((f) => (
          <label key={f.id} className="felt-picker__item" data-tapis={f.id}>
            <input type="radio" name={name} value={f.id} checked={felt === f.id} onChange={() => setFelt(f.id)} />
            <span className="felt-picker__swatch" aria-hidden="true" />
            <span className="xs">{f.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
