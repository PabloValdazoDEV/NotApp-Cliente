export default function PasswordRules({ validation }) {
  const rules = [["pass7", "7 caracteres"], ["passAZ", "Una mayúscula"], ["passN", "Un número"], ["passC", "Un carácter especial"]];
  return (
    <ul className="notapp-password-rules" aria-label="Requisitos de la contraseña">
      {rules.map(([key, label]) => <li key={key} className={validation[key] ? "met" : ""}><span aria-hidden="true">{validation[key] ? "✓" : "○"}</span>{label}</li>)}
    </ul>
  );
}
