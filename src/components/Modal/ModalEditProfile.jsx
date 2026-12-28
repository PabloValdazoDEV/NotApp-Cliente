import ModalFrame from "./ModalFrame";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue, useSetAtom } from "jotai";
import { fetchUser, user } from "../../store/userAtom";
import toast from "react-hot-toast";
import useFilePreview from "../../hooks/useFilePreview";
import { getProfile, updateProfile } from "../../api/profile";
import { PhotoPicker, SheetGroup, SheetRow } from "../Sheet/SheetParts";

export default function ModalEditProfile({ clickClose }) {
  const queryClient = useQueryClient();
  const userContext = useAtomValue(user);
  const [loadingAnimation, setLoadingAnimation] = useState(false);
  const fetchUserContext = useSetAtom(fetchUser);
  const [imageDelete, setImageDelete] = useState(false);

  const { data: profileData, error, isLoading } = useQuery({
    queryKey: ["getProfile", userContext.id],
    queryFn: () => {
      return getProfile(userContext.id);
    },
  });

  const {
    handleSubmit,
    register,
    watch,
    formState: { errors, dirtyFields },
    setValue,
    reset,
  } = useForm();
  const formId = useId();

  const mutationProfile = useMutation({
    mutationFn: updateProfile,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success("Perfil actualizado!");
      setLoadingAnimation(false);
      setImageDelete(false);
      clickClose();
      queryClient.invalidateQueries();
      fetchUserContext();
    },
    onError: () => {
      toast.error("Error al actualizar");
    },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });

  const onSubmit = (formData) => {
    if (loadingAnimation) return;

    if (formData.name.trim().length === 0) {
      setValue("name", profileData?.user.name);
    }
    setLoadingAnimation(true);
    mutationProfile.mutate({
      ...formData,
      name: formData.name.trim() || profileData?.user.name,
      user_id: userContext.id,
      file: imageDelete ? null : formData?.file[0],
      imageDelete,
    });
  };
  const watchedFile = watch("file");
  const [file] = watch(["file"]);
  const [filePreview] = useFilePreview(file);

  useEffect(() => {
    setImageDelete(false);
  }, [watchedFile]);

  // Los datos cargados pasan a ser los valores iniciales: «Guardar» se activa al cambiar algo.
  useEffect(() => {
    if (profileData?.user) reset({ name: profileData.user.name, email: profileData.user.email });
  }, [profileData?.user, reset]);

  if (error) {
    clickClose();
    return null;
  }

  const currentImage = profileData?.user?.image;
  const imageUrl = imageDelete ? "" : filePreview || (currentImage ? `https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_300/${currentImage}` : "");
  const changed = Object.keys(dirtyFields).some((field) => field !== "file") || Boolean(file?.length) || imageDelete;

  return (
    <ModalFrame title="Tu perfil" onClose={clickClose} busy={loadingAnimation} sheet action={{ label: "Guardar", busyLabel: "Guardando…", form: formId, disabled: isLoading || !changed }}>
      {isLoading ? <p className="rd-sg-empty">Cargando…</p> : (
        <form id={formId} className="rd-sheet-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <PhotoPicker id="edit-profile-image" register={register} setValue={setValue} imageUrl={imageUrl} onRemove={() => setImageDelete(true)} variant="avatar" fallback={<img src="/Avatar.png" alt="" />} label="foto de perfil" />
          <SheetGroup>
            <SheetRow label="Nombre" htmlFor="name" error={errors.name}>
              <input id="name" type="text" autoComplete="name" placeholder="Tu nombre" {...register("name", { required: true, validate: (value) => value.trim().length > 0 })} />
            </SheetRow>
            <SheetRow label="Correo" htmlFor="email" error={errors.email}>
              <input id="email" type="email" autoComplete="email" inputMode="email" placeholder="tu@correo.es" {...register("email", { required: true })} />
            </SheetRow>
          </SheetGroup>
          {(errors.name || errors.email) && <p className="rd-sg-error" role="alert">{errors.name ? "Escribe tu nombre." : "Escribe tu correo."}</p>}
        </form>
      )}
    </ModalFrame>
  );
}
