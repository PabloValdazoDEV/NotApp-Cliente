import { FiEye, FiEyeOff } from "react-icons/fi";
import InputGeneral from "../Input/InputGeneral";

export default function PasswordInput({ show, onToggle, ...props }) {
  return (
    <div className="notapp-auth-password">
      <InputGeneral {...props} type={show ? "text" : "password"} />
      <button type="button" onClick={onToggle} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={show}>
        {show ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
      </button>
    </div>
  );
}
