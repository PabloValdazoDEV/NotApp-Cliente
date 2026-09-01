import { useForm } from "react-hook-form";
import InputGeneral from "../components/Input/InputGeneral";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import useFilePreview from "../hooks/useFilePreview";
import { postHome } from "../api/home";
import { useMutation } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { user } from "../store/userAtom";
import { useNavigate } from "react-router";
import { useState } from "react";
import toast from "react-hot-toast";
import ImageSourceInputs from "../components/Input/ImageSourceInputs";
import StarterProductsPicker from "../components/Input/StarterProductsPicker";
import { STARTER_PRODUCTS } from "../constants/starterProducts";
import useOnlineStatus from "../hooks/useOnlineStatus";

export default function CreateHogar() {
  const userData = useAtomValue(user);
  const navegate = useNavigate();
  const isOnline = useOnlineStatus();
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

  const mutation = useMutation({
    mutationFn: postHome,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      toast.success("Hogar creado correctamente!");
      navegate("/");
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
      file: data.file[0],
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
    <>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col w-full justify-center items-center gap-5"
      >
        <div
          className="w-40 h-40 bg-cover bg-center rounded-full relative"
          style={{
            backgroundImage: `url(${filePreview ? filePreview : "/IMG.jpg"})`,
          }}
        >
          <div className="w-full h-full bg-white/30 transition-all duration-300 absolute rounded-full flex justify-center items-center text-4xl">
            +
          </div>
        </div>
        <ImageSourceInputs
          id="create-home-page-image"
          register={register}
          setValue={setValue}
          className="justify-center"
        />
        {errors.name && (
          <p className="text-red-500 text-xs">El nombre es obligatorio</p>
        )}
        <InputGeneral
          placeholder="Nombre del hogar..."
          className="md:w-80"
          type="text"
          id="name"
          name="name"
          {...register("name", { required: true })}
        />
        <div className="w-full max-w-2xl">
          <StarterProductsPicker
            enabled={useStarterProducts}
            onEnabledChange={setUseStarterProducts}
            selectedIds={selectedStarterProductIds}
            onSelectedIdsChange={setSelectedStarterProductIds}
            includeImages={importStarterImages}
            onIncludeImagesChange={setImportStarterImages}
          />
        </div>
        <ButtonGeneral
          loading={loadingAnimation}
          type="submit"
          children={"Crear hogar"}
          className="text-white"
          disabled={!isOnline}
          title={
            isOnline
              ? "Crear hogar"
              : "Crear hogares necesita conexión a internet"
          }
        />
      </form>
    </>
  );
}
