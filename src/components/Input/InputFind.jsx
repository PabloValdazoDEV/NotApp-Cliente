import { FaMagnifyingGlass } from "react-icons/fa6";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import InputGeneral from "./InputGeneral";
import { VscClearAll } from "react-icons/vsc";
import ButtonSecondary from "../Buttons/ButtonSecondary";

export default function InputForm({
  submitPrimary,
  submitSecondary,
  placeholder,
  id,
  className,
  ...rest
}) {
  return (
    <form
      onSubmit={submitPrimary}
      className={`${className ? className : "flex flex-row gap-3  w-full items-center"}`}
    >
      <InputGeneral
        placeholder={placeholder}
        type="text"
        id={id}
        name={id}
        {...rest}
      />
      <ButtonSecondary
        onClick={submitSecondary}
        aria-label="Limpiar búsqueda"
        className="h-12 px-3"
        children={<VscClearAll className="text-xl" aria-hidden="true" />}
      />
      <ButtonGeneral
        type="submit"
        className="h-12"
        ariaLabel="Buscar"
        children={<FaMagnifyingGlass className="text-xl text-white" aria-hidden="true" />}
      />
    </form>
  );
}
