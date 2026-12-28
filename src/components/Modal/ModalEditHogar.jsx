import ModalFrame from "./ModalFrame";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import useFilePreview from "../../hooks/useFilePreview";
import { updateHome } from "../../api/home";
import { PhotoPicker, SheetGroup, SheetRow } from "../Sheet/SheetParts";
import { MdOutlineHome } from "react-icons/md";

export default function ModalEditHogar({ clickClose, name, image, hogar_id }) {
  const queryClient = useQueryClient();
  const [imageDelete, setImageDelete] = useState(false);
  const [loading, setLoading] = useState(false);

  const {
    handleSubmit,
    register,
    watch,
    formState: { errors, dirtyFields },
    setValue,
  } = useForm({ defaultValues: { name } });
  const formId = useId();

  const mutationUpdateHogar = useMutation({
    mutationFn: updateHome,
    onSuccess: (response) => {
      const result = response?.data || response;
      if (result?.success === false) {
        toast.error(result.message);
        return;
      }

      toast.success("Hogar actualizado correctamente!");
      queryClient.invalidateQueries();
      setImageDelete(false);
      clickClose();
    },
    onError: () => toast.error("No se ha podido actualizar el hogar"),
    onSettled: () => {
      setLoading(false);
    },
  });

  const onSubmit = (data) => {
    if (loading) return;

    if (data.name.trim().length === 0) {
      setValue("name", name);
    }
    setLoading(true);
    mutationUpdateHogar.mutate({
      ...data,
      name: data.name.trim() || name,
      id: hogar_id,
      file: imageDelete ? null : data?.file[0],
      imageDelete,
    });
  };

  const watchedFile = watch("file");
  const [file] = watch(["file"]);
  const [filePreview] = useFilePreview(file);

  useEffect(() => {
    setImageDelete(false);
  }, [watchedFile]);

  useEffect(() => {
    setValue("name", name);
  }, [name, setValue]);

  const imageUrl = imageDelete ? "" : filePreview || (image ? `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_700/${image}` : "");
  const changed = Object.keys(dirtyFields).some((field) => field !== "file") || Boolean(file?.length) || imageDelete;

  return (
    <ModalFrame title="Editar hogar" onClose={clickClose} busy={loading} sheet action={{ label: "Guardar", busyLabel: "Guardando…", form: formId, disabled: !changed }}>
      <form id={formId} className="rd-sheet-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <PhotoPicker id="edit-home-image" register={register} setValue={setValue} imageUrl={imageUrl} onRemove={() => setImageDelete(true)} variant="home" fallback={<MdOutlineHome aria-hidden="true" />} label="foto del hogar" />
        <SheetGroup hint="La foto se ve en la lista de hogares y en el mosaico.">
          <SheetRow label="Nombre" htmlFor="name" error={errors.name}>
            <input id="name" type="text" placeholder="Ej. Casa de Juan" autoComplete="off" {...register("name", { required: true, validate: (value) => value.trim().length > 0 })} />
          </SheetRow>
        </SheetGroup>
        {errors.name && <p className="rd-sg-error" role="alert">Escribe el nombre del hogar.</p>}
      </form>
    </ModalFrame>
  );
}
