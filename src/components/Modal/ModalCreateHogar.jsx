import ModalFrame from "./ModalFrame";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { user } from "../../store/userAtom";
import toast from "react-hot-toast";
import useFilePreview from "../../hooks/useFilePreview";
import { postHome } from "../../api/home";
import { PhotoPicker, SheetGroup, SheetRow } from "../Sheet/SheetParts";
import { MdOutlineHome } from "react-icons/md";
import StarterProductsPicker from "../Input/StarterProductsPicker";
import { STARTER_PRODUCTS } from "../../constants/starterProducts";

export default function ModalCreateHogar({ clickClose, isOnline = navigator.onLine }) {
  const userData = useAtomValue(user);
  const queryClient = useQueryClient();
  const [loadingAnimation, setLoadingAnimation] = useState(false);
  const [useStarterProducts, setUseStarterProducts] = useState(false);
  const [importStarterImages, setImportStarterImages] = useState(false);
  const [selectedStarterProductIds, setSelectedStarterProductIds] = useState(
    STARTER_PRODUCTS.map((product) => product.id)
  );

  const {
    handleSubmit,
    register,
    formState: { errors },
    watch,
    setValue,
  } = useForm();
  const formId = useId();

  const mutation = useMutation({
    mutationFn: postHome,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success("Hogar creado correctamente!");
      queryClient.invalidateQueries();
      clickClose();
    },
    onSettled: () => {
      setLoadingAnimation(false);
    },
  });

  const onSubmit = (data) => {
    if (loadingAnimation) return;

    if (!isOnline) {
      toast.error("Crear hogares necesita conexión a internet");
      return;
    }

    const formData = {
      user_id: userData.id,
      name: data.name,
      file: data.file?.[0],
    };
    if (useStarterProducts) {
      formData.initial_items = JSON.stringify(
        STARTER_PRODUCTS.filter((product) =>
          selectedStarterProductIds.includes(product.id)
        )
      );
      formData.include_initial_item_images = importStarterImages;
    }
    setLoadingAnimation(true);

    mutation.mutate(formData);
  };

  const [file] = watch(["file"]);
  const [filePreview] = useFilePreview(file);

  return (
    <ModalFrame title="Nuevo hogar" onClose={clickClose} busy={loadingAnimation} sheet detent="expand" action={{ label: "Crear", busyLabel: "Creando…", form: formId, disabled: !isOnline }}>
      <form id={formId} className="rd-sheet-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <PhotoPicker id="create-home-modal-image" register={register} setValue={setValue} imageUrl={filePreview || ""} onRemove={() => setValue("file", null)} variant="home" fallback={<MdOutlineHome aria-hidden="true" />} label="foto del hogar" />
        <SheetGroup hint={isOnline ? "Podrás invitar a más personas cuando lo crees." : "Crear hogares necesita conexión a internet."}>
          <SheetRow label="Nombre" htmlFor="hogar-name" error={errors.name}>
            <input id="hogar-name" type="text" placeholder="Ej. Casa del pueblo" autoComplete="off" {...register("name", { required: true, validate: (value) => value.trim().length > 0 })} />
          </SheetRow>
        </SheetGroup>
        {errors.name && <p className="rd-sg-error" role="alert">Escribe el nombre del hogar.</p>}
        <div className="rd-sheet-legacy">
          <StarterProductsPicker
            enabled={useStarterProducts}
            onEnabledChange={setUseStarterProducts}
            selectedIds={selectedStarterProductIds}
            onSelectedIdsChange={setSelectedStarterProductIds}
            includeImages={importStarterImages}
            onIncludeImagesChange={setImportStarterImages}
          />
        </div>
      </form>
    </ModalFrame>
  );
}
