import ModalFrame from "./ModalFrame";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { SheetGroup, SheetRow } from "../Sheet/SheetParts";
import { useId } from "react";
import { postList } from "../../api/list";

const getDefaultListTitle = () => {
  const date = new Date();
  const month = new Intl.DateTimeFormat("es-ES", { month: "short" }).format(date).replace(".", "");
  return `Compra · ${date.getDate()} ${month}`;
};

export default function ModalList({ onClickClosed, id_home, onCreated }) {
  const queryClient = useQueryClient();
  const formId = useId();
  // Cuántos productos habituales hay (si el hogar ya está cargado en la app).
  const homeItems = queryClient.getQueryData(["getHome", id_home])?.items;
  const recurringCount = Array.isArray(homeItems) ? homeItems.filter((item) => item.is_recurring === true || item.is_recurring === "true").length : null;
  const { handleSubmit, register, formState, watch } = useForm({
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

  const startWith = watch("include_recurring_items");
  return (
    <ModalFrame title="Nueva lista" onClose={onClickClosed} busy={mutation.isPending} sheet className="rd-sheet-short" action={{ label: "Crear", busyLabel: "Creando…", form: formId }}>
      <form id={formId} onSubmit={handleSubmit(onSubmit)} className="rd-sheet-form" noValidate>
        <SheetGroup>
          <SheetRow label="Nombre" htmlFor="title" error={formState.errors.title}>
            <input id="title" type="text" autoComplete="off" {...register("title", { required: "Escribe un nombre", validate: (value) => value.trim().length > 0 || "Escribe un nombre" })} />
          </SheetRow>
        </SheetGroup>
        {formState.errors.title && <p className="rd-sg-error" role="alert">{formState.errors.title.message}</p>}
        <SheetGroup title="Empezar con">
          <label className={`rd-sr rd-sr-choice ${startWith === "false" ? "is-on" : ""}`}>
            <input type="radio" value="false" {...register("include_recurring_items")} />
            <span className="rd-sr-text"><b>Lista vacía</b><small>Añades los productos después.</small></span>
          </label>
          <label className={`rd-sr rd-sr-choice ${startWith === "true" ? "is-on" : ""} ${recurringCount === 0 ? "is-off" : ""}`}>
            <input type="radio" value="true" disabled={recurringCount === 0} {...register("include_recurring_items")} />
            <span className="rd-sr-text"><b>Mis productos habituales</b><small>{recurringCount === null ? "Los que tengas marcados como habituales." : recurringCount === 0 ? "Aún no tienes productos habituales. Márcalos al editar un producto." : `Los ${recurringCount} que tienes marcados.`}</small></span>
          </label>
        </SheetGroup>
        <button type="submit" className="rd-btn fill wide rd-sheet-main" disabled={mutation.isPending}>{mutation.isPending ? "Creando…" : "Crear y añadir productos"}</button>
      </form>
    </ModalFrame>
  );
}
