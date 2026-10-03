import ModalFrame from "./ModalFrame";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IoMdClose } from "react-icons/io";
import toast from "react-hot-toast";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";
import InputGeneral from "../Input/InputGeneral";
import { postList } from "../../api/list";

const getDefaultListTitle = () => {
  const date = new Date();
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return `Compra - ${day}/${month}/${date.getFullYear()}`;
};

export default function ModalList({ onClickClosed, id_home, onCreated }) {
  const queryClient = useQueryClient();
  const { handleSubmit, register, formState } = useForm({
    defaultValues: {
      title: getDefaultListTitle(),
      include_recurring_items: "false",
    },
  });

  const mutation = useMutation({
    mutationFn: postList,
    onSuccess: (response) => {
      const result = response?.data || response;
      if (result?.success === false) {
        toast.error(result.message);
        return;
      }

      toast.success("Lista creada correctamente!");
      onClickClosed();
      queryClient.invalidateQueries();
      onCreated?.(result.list);
    },
    onError: () => {
      toast.error("Error al crear la lista!");
    },
  });

  const onSubmit = (data) => {
    mutation.mutate({
      ...data,
      id_home,
      title: data.title.trim(),
      include_recurring_items: data.include_recurring_items === "true",
    });
  };

  return (
    <ModalFrame title="Crear lista" onClose={onClickClosed} busy={mutation.isPending} mode="legacy">
      <div className="relative flex w-full max-w-md flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-100 p-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Crear lista</h2>
            <p className="mt-1 text-sm text-gray-500">
              Empieza desde cero o carga tus productos habituales.
            </p>
          </div>
          <button
            type="button"
            onClick={onClickClosed}
            className="rounded-full p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
            aria-label="Cerrar"
          >
            <IoMdClose size={22} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex w-full flex-col gap-5 p-5"
        >
          <div>
            <label
              htmlFor="title"
              className="mb-2 block text-sm font-semibold text-gray-700"
            >
              Nombre de la lista
            </label>
            <InputGeneral
              placeholder="Nombre de la lista"
              type="text"
              id="title"
              {...register("title", { required: "Escribe un nombre", validate: (value) => value.trim().length > 0 || "Escribe un nombre" })}
            />
            {formState.errors.title && <p className="text-xs text-red-600 mt-2">{formState.errors.title.message}</p>}
          </div>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-sm font-semibold text-gray-700">
              Productos iniciales
            </legend>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-4 transition hover:border-(--color-primary)/40">
              <input
                type="radio"
                value="false"
                className="mt-0.5 h-5 w-5 cursor-pointer accent-[color:var(--color-primary)]"
                {...register("include_recurring_items")}
              />
              <span>
                <span className="block text-sm font-semibold text-gray-800">
                  Crear lista vacía
                </span>
                <span className="mt-1 block text-xs text-gray-500">
                  Añadirás los productos manualmente después.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-4 transition hover:border-(--color-primary)/40">
              <input
                type="radio"
                value="true"
                className="mt-0.5 h-5 w-5 cursor-pointer accent-[color:var(--color-primary)]"
                {...register("include_recurring_items")}
              />
              <span>
                <span className="block text-sm font-semibold text-gray-800">
                  Cargar productos recurrentes
                </span>
                <span className="mt-1 block text-xs text-gray-500">
                  Incluye los productos que hayas marcado como recurrentes.
                </span>
              </span>
            </label>
          </fieldset>

          <div className="grid grid-cols-2 gap-3 border-t border-gray-100 pt-5">
            <ButtonSecondary
              type="button"
              className="w-full"
              onClick={onClickClosed}
            >
              Cancelar
            </ButtonSecondary>
            <ButtonGeneral
              loading={formState.isSubmitting || mutation.isPending}
              type="submit"
              className="w-full text-white"
            >
              Crear lista
            </ButtonGeneral>
          </div>
        </form>
      </div>
    </ModalFrame>
  );
}
