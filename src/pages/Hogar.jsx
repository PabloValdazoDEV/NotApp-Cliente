import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useCallback, useEffect, useState } from "react";
import { FaUserGroup } from "react-icons/fa6";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getHome, deleteHome } from "../api/home";
import { IoArrowBack } from "react-icons/io5";
import { deleteMember, updateMember } from "../api/member";
import { useAtomValue } from "jotai";
import { user } from "../store/userAtom";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import ModalGeneral from "../components/Modal/ModalGeneral";
import CardItem from "../components/Cards/CardItem";
import ModalItem from "../components/Modal/ModalItem";
import toast from "react-hot-toast";
import { filterParamsItems } from "../api/item";
import { filterParamsList } from "../api/list";
import CardList from "../components/Cards/CardList";
import ModalList from "../components/Modal/ModalList";
import Pagination from "../components/Pagination/Pagination";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import ModalEditHogar from "../components/Modal/ModalEditHogar";
import HogarMembers from "./HogarMembers";
import ModalImportItems from "../components/Modal/ModalImportItems";
import { getPaginatedRows } from "../utils/pagination";
import { ListSkeleton, PageSkeleton } from "../components/Skeleton/Skeleton";
import InputGeneral from "../components/Input/InputGeneral";
import { CATEGORY_LABELS } from "../constants/categories";
import { SUPERMARKET_LABELS } from "../constants/supermarkets";
import { MdContentCopy } from "react-icons/md";
import { readOfflineCache, writeOfflineCache } from "../utils/offlineStorage";
import useOnlineStatus from "../hooks/useOnlineStatus";

const getListStatus = (list) => {
  const itemsList = list.itemsList || [];
  const pendingItems = itemsList.filter((itemList) => {
    const status = itemList.status || (itemList.check_take ? "FOUND" : "PENDING");
    return status === "PENDING";
  }).length;

  return {
    isComplete: itemsList.length > 0 && pendingItems === 0,
    createdAt: new Date(list.createdAt || 0).getTime(),
  };
};

const sortListsForHome = (lists = []) => {
  return [...lists].sort((a, b) => {
    const aStatus = getListStatus(a);
    const bStatus = getListStatus(b);

    if (aStatus.isComplete !== bStatus.isComplete) {
      return aStatus.isComplete ? 1 : -1;
    }

    return bStatus.createdAt - aStatus.createdAt;
  });
};

const getPrimaryCategoryLabel = (item) => {
  const category = item.categories?.[0] || "OTROS";
  return CATEGORY_LABELS[category] || category;
};

const buildProductsExportPrompt = (homeName, items = []) => {
  const sortedItems = [...items].sort((a, b) => {
    const categoryResult = getPrimaryCategoryLabel(a).localeCompare(
      getPrimaryCategoryLabel(b)
    );

    if (categoryResult !== 0) return categoryResult;
    return a.name.localeCompare(b.name);
  });
  const groups = sortedItems.reduce((acc, item) => {
    const categoryLabel = getPrimaryCategoryLabel(item);
    acc[categoryLabel] = acc[categoryLabel] || [];
    acc[categoryLabel].push(item);
    return acc;
  }, {});
  const productLines = Object.entries(groups).flatMap(([category, groupItems]) => [
    `## ${category}`,
    ...groupItems.map((item) => {
      const details = [
        item.description ? `descripcion: ${item.description}` : "",
        item.supermarket && item.supermarket !== "CUALQUIERA"
          ? `supermercado: ${
              SUPERMARKET_LABELS[item.supermarket] || item.supermarket
            }`
          : "",
        item.price ? `precio aprox: ${item.price}` : "",
      ].filter(Boolean);

      return `- ${item.name}${details.length ? ` (${details.join("; ")})` : ""}`;
    }),
    "",
  ]);

  return [
    `# Productos de NotApp - ${homeName || "Mi hogar"}`,
    "",
    "Quiero que me ayudes a hacer una lista de compra usando estos productos.",
    "Usa los nombres exactos de este catálogo siempre que puedas.",
    "",
    "Cuando me respondas, dame primero un bloque de productos para pegar/importar en NotApp con este formato:",
    "",
    "```text",
    "Nombre exacto del producto xCantidad",
    "Otro producto x2",
    "```",
    "",
    "Reglas:",
    "- Una línea por producto.",
    "- No añadas explicaciones antes del bloque de texto.",
    '- Después del bloque añade exactamente esta frase: "Copia el bloque anterior, ve a una lista en NotApp y pulsa el botón Importar texto para pegarlo."',
    "- Si necesitas un producto que no aparece en el catálogo, usa un nombre claro y corto.",
    "- Si dudas entre dos nombres, usa el que aparezca literalmente en el catálogo.",
    "",
    "Catálogo disponible:",
    "",
    ...productLines,
  ].join("\n");
};

const copyTextToClipboard = async (text) => {
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some installed mobile browsers expose the API but block the write.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "0";
  textarea.style.width = "1px";
  textarea.style.height = "1px";
  textarea.style.opacity = "0";

  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);

  if (!copied) {
    throw new Error("Clipboard copy failed");
  }
};

const getHomePlanBadge = (home) => {
  const isPremium = home?.effective_plan && home.effective_plan !== "FREE";

  return {
    label: isPremium ? "Premium" : "Free",
    className: isPremium
      ? "border-blue-100 bg-blue-50 text-blue-700"
      : "border-gray-200 bg-gray-50 text-gray-600",
  };
};

export default function Hogar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hogar_id } = useParams();
  const userContext = useAtomValue(user);
  const isOnline = useOnlineStatus();

  const requireOnline = (message = "Esta acción necesita conexión a internet") => {
    if (isOnline) return true;
    toast.error(message);
    return false;
  };

  // UseStates
  const [elementParams, setElementParams] = useState({
    element: searchParams.get("element") || "lista",
    page: Number(searchParams.get("page")) || 1,
    name: searchParams.get("name") || "",
    title: searchParams.get("title") || "",
    category: searchParams.get("category") || "",
  });
  const [modalDeleteHogar, setModalDeleteHogar] = useState(false);
  const [modalCreateItem, setModalCreateItem] = useState(false);
  const [modalEditItem, setModalEditItem] = useState(false);
  const [modalEditItemImage, setModalEditItemImage] = useState(false);
  const [modalMember, setModalMember] = useState(false);
  const [modalCreateList, setModalCreateList] = useState(null);
  const [modalEditHogar, setModalEditHogar] = useState(false);
  const [modalImportItems, setModalImportItems] = useState(false);
  const [dataEdit, setDataEdit] = useState({});
  const [isOwner, setIsOwner] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [newOwnerMemberId, setNewOwnerMemberId] = useState("");
  const [active, setActive] = useState({
    hogar: false,
    productos: elementParams.element === "productos" ? true : false,
    listas: elementParams.element === "lista" ? true : false,
  });
  const [productSearchValue, setProductSearchValue] = useState(
    searchParams.get("name") || ""
  );
  const [listSearchValue, setListSearchValue] = useState(
    searchParams.get("title") || ""
  );

  const setHogarSection = useCallback((section) => {
    setProductSearchValue("");
    setListSearchValue("");
    const nextActive = {
      hogar: section === "hogar",
      productos: section === "productos",
      listas: section === "lista",
    };

    setActive(nextActive);
    setElementParams({
      element: section === "lista" ? "lista" : section === "productos" ? "productos" : "",
      page: 1,
      name: "",
      title: "",
      category: "",
    });
  }, []);

  const {
    data: dataHogar,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["getHome", hogar_id],
    initialData: () =>
      readOfflineCache(userContext?.id, `home:${hogar_id}`) || undefined,
    queryFn: async () => {
      const response = await getHome(hogar_id);

      if (response && response.success !== false && response.id) {
        writeOfflineCache(userContext?.id, `home:${hogar_id}`, response);
        return response;
      }

      return (
        readOfflineCache(userContext?.id, `home:${hogar_id}`) || response
      );
    },
  });

  // Mutations
  const mutationDeleteHogar = useMutation({
    mutationFn: deleteHome,
    onSuccess: () => {
      toast("Hogar borrado correctamente!", {
        icon: "🗑️",
      });
      queryClient.invalidateQueries();
      navigate("/");
    },
  });

  const mutationDeleteMember = useMutation({
    mutationFn: deleteMember,
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message);
      }
      queryClient.invalidateQueries();
    },
  });

  const mutationTransferOwner = useMutation({
    mutationFn: async (memberId) => {
      const myMember = dataHogar?.members?.find(
        (member) => member.user_id === userContext.id
      );

      if (!myMember?.id) {
        return { success: false, message: "No se ha podido encontrar tu usuario en el hogar" };
      }

      const updateResponse = await updateMember({
        id: memberId,
        role: "OWNER",
      });

      if (updateResponse?.success === false) return updateResponse;

      const deleteResponse = await deleteMember(myMember.id);
      if (deleteResponse?.success === false) return deleteResponse;

      return {
        success: true,
        message: "Se ha cambiado el propietario y has salido del hogar",
      };
    },
    onSuccess: (data) => {
      if (data?.success === false) {
        toast.error(data.message);
        return;
      }

      toast.success(data?.message || "Has salido del hogar");
      queryClient.invalidateQueries();
      navigate("/");
    },
  });

  // const mutationUpdateMember = useMutation({
  //   mutationFn: updateMember,
  //   onSuccess: (data) => {
  //     if (data.success === false) {
  //       toast.error(data.message);
  //     } else {
  //       toast.success(data.message);
  //     }
  //     queryClient.invalidateQueries();
  //   },
  // });

  // UseEfects

  useEffect(() => {
    if (dataHogar?.members) {
      const isOwner = dataHogar.members.filter(
        (member) => member.user_id === userContext.id
      );
      setIsOwner(isOwner[0].role === "OWNER");
      setIsAdmin(isOwner[0].role === "ADMIN");
    }
  }, [dataHogar, userContext]);

  useEffect(() => {
    setSearchParams(elementParams, { replace: true });
    if (elementParams.element == "lista") {
      mutateFilterParamsList(elementParams);
    } else {
      mutateFilterParamsItem(elementParams);
    }
  }, [elementParams]);

  useEffect(() => {
    setSearchParams(elementParams, { replace: true });
  }, []);

  useEffect(() => {
    const setTourSection = (event) => {
      if (["hogar", "lista", "productos"].includes(event.detail)) {
        setHogarSection(event.detail);
      }
    };

    window.addEventListener("notapp:tour:set-home-section", setTourSection);

    return () => {
      window.removeEventListener("notapp:tour:set-home-section", setTourSection);
    };
  }, [setHogarSection]);

  // Mutations with Data

  const {
    mutate: mutateFilterParamsItem,
    data: dataParamsMutateItem,
    isPending: isLoadingParamsMutateItem,
    // error: errorParamsMutate,
  } = useMutation({
    mutationFn: (params) => filterParamsItems({ ...params, id_home: hogar_id }),
    onSuccess: (data) => {
      if (data.success === false) {
        if (navigator.onLine) toast.error(data.message);
        return;
      }
      queryClient.invalidateQueries();
    },
  });

  const {
    mutate: mutateFilterParamsList,
    data: dataParamsMutateList,
    isPending: isLoadingParamsMutateList,
    // error: errorParamsMutate,
  } = useMutation({
    mutationFn: (params) => filterParamsList({ ...params, id_home: hogar_id }),
    onSuccess: (data) => {
      if (data.success === false) {
        if (navigator.onLine) toast.error(data.message);
        return;
      }
      queryClient.invalidateQueries();
    },
  });

  useEffect(() => {
    if (!active.listas) return;

    const refreshLists = () => {
      mutateFilterParamsList(elementParams);
    };
    const intervalId = window.setInterval(refreshLists, 6000);

    window.addEventListener("focus", refreshLists);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshLists);
    };
  }, [active.listas, elementParams, mutateFilterParamsList]);

  useEffect(() => {
    if (!active.listas) return;

    const searchTimer = setTimeout(() => {
      const nextTitle = listSearchValue.trim();

      setElementParams((prev) => {
        if (prev.title === nextTitle && prev.page === 1) return prev;

        return {
          ...prev,
          element: "lista",
          page: 1,
          title: nextTitle,
        };
      });
    }, 250);

    return () => clearTimeout(searchTimer);
  }, [active.listas, listSearchValue]);

  useEffect(() => {
    if (!active.productos) return;

    const searchTimer = setTimeout(() => {
      const nextName = productSearchValue.trim();

      setElementParams((prev) => {
        if (prev.name === nextName && prev.page === 1) return prev;

        return {
          ...prev,
          element: "productos",
          page: 1,
          name: nextName,
        };
      });
    }, 250);

    return () => clearTimeout(searchTimer);
  }, [active.productos, productSearchValue]);

  const onSubmitClearListSearch = () => {
    setListSearchValue("");
    setElementParams((prev) => ({
      ...prev,
      element: "lista",
      page: 1,
      title: "",
    }));
  };
  const onSubmitClearProductSearch = () => {
    setProductSearchValue("");
    setElementParams((prev) => ({
      ...prev,
      element: "productos",
      page: 1,
      name: "",
    }));
  };
  const onCopyProductsForChatGpt = async () => {
    const products = dataHogar?.items || [];

    if (products.length === 0) {
      toast.error("No hay productos para copiar");
      return;
    }

    try {
      await copyTextToClipboard(buildProductsExportPrompt(dataHogar?.name, products));
      toast.success("Productos copiados para ChatGPT");
    } catch {
      toast.error("No se ha podido copiar al portapapeles");
    }
  };
  const onSubmitDteleteHogar = () => {
    mutationDeleteHogar.mutate(hogar_id);
  };

  if (isLoading) {
    return <PageSkeleton />;
  }
  if (error || !dataHogar || dataHogar.success === false) {
    return (
      <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
        <p>
          {navigator.onLine
            ? "No se ha podido cargar el hogar."
            : "Este hogar todavía no tiene una copia guardada en el dispositivo."}
        </p>
        <ButtonSecondary onClick={() => navigate("/home")}>
          Volver a mis hogares
        </ButtonSecondary>
      </div>
    );
  }

  const itemRowsFromServer = getPaginatedRows(dataParamsMutateItem);
  const listRowsFromServer = getPaginatedRows(dataParamsMutateList);
  const useCachedHomeRows =
    !navigator.onLine ||
    dataParamsMutateItem === undefined ||
    dataParamsMutateItem?.success === false;
  const useCachedListRows =
    !navigator.onLine ||
    dataParamsMutateList === undefined ||
    dataParamsMutateList?.success === false;
  const itemRows = useCachedHomeRows
    ? dataHogar?.items || []
    : itemRowsFromServer;
  const listRows = useCachedListRows
    ? dataHogar?.lists || []
    : listRowsFromServer;
  const homePlanBadge = getHomePlanBadge(dataHogar);
  const otherMembers =
    dataHogar?.members?.filter((member) => member.user_id !== userContext.id) ||
    [];
  const selectedNewOwnerMemberId = newOwnerMemberId || otherMembers[0]?.id || "";

  return (
    <>
      <main
        className="relative h-full flex flex-col justify-center items-center gap-5 "
      >
        {/* <div className="flex flex-row justify-center gap-3 items-center">
          <div
            className={` flex-row gap-3 hidden md:flex ml-10 ${
              active.hogar && "md:hidden"
            }`}
          >
            {active.productos && (
              <InputForm
                submitPrimary={handleSubmit(onSubmiFindItems)}
                submitSecondary={onSubmitClearParams}
                placeholder="Nombre del Pro..."
                id="nameFindItem"
                {...register("nameFindItem")}
              />
            )}
            {active.listas && (
              <InputForm
                submitPrimary={handleSubmit(onSubmiFindList)}
                submitSecondary={onSubmitClearParams}
                placeholder="Nombre de la List..."
                id="titleFindList"
                {...register("titleFindList")}
              />
            )}
          </div>
        </div> */}

        {/* {console.log(dataHogar)} */}
        <div className="bg-white  rounded-xl shadow-sm border border-[#e5e7eb] overflow-hidden w-full relative">
          <Link
            to="/home"
            className=" no-underline text-white inline-flex mb-4 hover:scale-105 absolute top-5 left-5"
          >
            <IoArrowBack className="text-2xl mr-1 " /> Atras
          </Link>
          <img
            src={`https://lh3.googleusercontent.com/aida-public/AB6AXuDKajS7YlhPUhbXXYWyGWxk6uhNY-WyRJ5kwR2vqfgvsAURnue1NXQcLGbtiU_EWMOhI43KfLzse-yuz6TwfT0Kx1Ihk7ga5VqtL36LJzBNf8POmplgpkG66Gcsw5vnLFUAUkn_qMoSJo2pk2KR1t1Jd9yLjeTGmdhGApLG3OrAqQvdeFqhXEauf2HazCalPkH71qBTNbxpkAvRBqWaSg2BimsmA1sVfclQ_gf8G7-6T040ntj2A5BIV0Huef0nABWcqLiaWkH_hp6Y`}
            alt="Preview imagen perfil"
            className="w-full h-28 object-cover"
          />
          <div className="px-6 pb-6 relative">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end -mt-10 mb-4">
              {dataHogar?.image && (
                <img
                  src={`https://res.cloudinary.com/${
                    import.meta.env.VITE_NAME_CLOUDINARY
                  }/image/upload/f_auto,q_auto,w_500/${dataHogar?.image}`}
                  alt="Preview imagen perfil"
                  className="shadow-md h-24 w-24 sm:h-32 sm:w-32 object-cover rounded-xl bg-white border-4 border-white"
                />
              )}

              <div
                className={`flex flex-col flex-1 min-w-0 mb-1 ${
                  !dataHogar.image && "mt-12"
                }`}
              >
                <h1 className="text-[#111318] text-2xl sm:text-3xl font-bold leading-tight truncate">
                  {dataHogar?.name}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-[#616f89] text-sm font-medium flex flex-row gap-2 items-center">
                    <FaUserGroup /> {dataHogar?.members?.length || 0} miembros
                  </p>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-bold ${homePlanBadge.className}`}
                  >
                    {homePlanBadge.label}
                  </span>
                </div>
              </div>
              <div className="flex gap-3 w-full sm:w-auto mt-2 sm:mt-0">
                {isOwner && (
                  <>
                    <ButtonSecondary
                      className="rounded-lg "
                      children="Editar hogar"
                      disabled={!isOnline}
                      title={
                        isOnline
                          ? "Editar hogar"
                          : "Editar el hogar necesita conexión a internet"
                      }
                      onClick={() => {
                        if (requireOnline("Editar el hogar necesita conexión a internet")) {
                          setModalEditHogar(true);
                        }
                      }}
                    />
                    <ButtonSecondary
                      className="text-red-500"
                      children="Eliminar hogar"
                      disabled={!isOnline}
                      title={
                        isOnline
                          ? "Eliminar hogar"
                          : "Eliminar el hogar necesita conexión a internet"
                      }
                      onClick={() => {
                        if (requireOnline("Eliminar el hogar necesita conexión a internet")) {
                          setModalDeleteHogar(true);
                        }
                      }}
                    />
                  </>
                )}
                {isAdmin && (
                  <>
                    <ButtonSecondary
                      // className="rounded-lg border border-[#dbdfe6]"
                      children="Editar hogar"
                      disabled={!isOnline}
                      title={
                        isOnline
                          ? "Editar hogar"
                          : "Editar el hogar necesita conexión a internet"
                      }
                      onClick={() => {
                        if (requireOnline("Editar el hogar necesita conexión a internet")) {
                          setModalEditHogar(true);
                        }
                      }}
                    />
                    <ButtonSecondary
                      className="text-red-500"
                      children="Salir del hogar"
                      disabled={!isOnline}
                      title={
                        isOnline
                          ? "Salir del hogar"
                          : "Salir del hogar necesita conexión a internet"
                      }
                      onClick={() => {
                        if (requireOnline("Salir del hogar necesita conexión a internet")) {
                          setModalMember(true);
                        }
                      }}
                    />
                  </>
                )}
                {!isOwner && !isAdmin && (
                  <ButtonSecondary
                    className="text-red-500 "
                    children="Salir del hogar"
                    disabled={!isOnline}
                    title={
                      isOnline
                        ? "Salir del hogar"
                        : "Salir del hogar necesita conexión a internet"
                    }
                    onClick={() => {
                      if (requireOnline("Salir del hogar necesita conexión a internet")) {
                        setModalMember(true);
                      }
                    }}
                  />
                )}
              </div>
            </div>
            <div
              data-tour="hogar-tabs"
              className="flex justify-around md:justify-start border-b border-[#dbdfe6] mt-6 overflow-x-auto no-scrollbar"
            >
              {(isOwner || isAdmin) && (
                <p
                  data-tour="hogar-members-tab"
                  className={`flex items-center justify-center px-3 py-3 border-b-2 transition-colors cursor-pointer ${
                    active.hogar
                      ? "border-[color:var(--color-primary)]  text-(--color-primary) text-sm font-bold whitespace-nowrap"
                      : "border-transparent text-[#616f89]  text-sm font-semibold whitespace-nowrap hover:text-[#111318]"
                  }`}
                  onClick={() => {
                    setHogarSection("hogar");
                  }}
                >
                  Miembros
                </p>
              )}
              <p
                data-tour="hogar-lists-tab"
                className={`flex items-center justify-center px-3 py-3 border-b-2 transition-colors cursor-pointer  ${
                  active.listas
                    ? "border-[color:var(--color-primary)]  text-(--color-primary) text-sm font-bold whitespace-nowrap"
                    : "border-transparent text-[#616f89]  text-sm font-semibold whitespace-nowrap hover:text-[#111318]"
                }`}
                onClick={() => {
                  setHogarSection("lista");
                }}
              >
                Lista
              </p>
              <p
                data-tour="hogar-menu-tab"
                className="flex items-center justify-center border-b-2 border-transparent px-3 py-3 text-sm font-semibold whitespace-nowrap text-[#616f89] transition-colors hover:text-[#111318] cursor-pointer"
                onClick={() => {
                  navigate(`/hogar/${hogar_id}/menu`);
                }}
              >
                Menú
              </p>
              <p
                data-tour="hogar-products-tab"
                className={`flex items-center justify-center px-3 py-3 border-b-2 transition-colors cursor-pointer  ${
                  active.productos
                    ? "border-[color:var(--color-primary)]  text-(--color-primary) text-sm font-bold whitespace-nowrap"
                    : "border-transparent text-[#616f89]  text-sm font-semibold whitespace-nowrap hover:text-[#111318]"
                }`}
                onClick={() => {
                  setHogarSection("productos");
                }}
              >
                Productos
              </p>
            </div>
          </div>
        </div>

        {/* // No Eliminar
        <div className="bg-white  rounded-xl shadow-sm border border-[#e5e7eb] overflow-hidden w-full relative">
          {" "}
          <div className="px-6 py-6 flex flex-row justify-center items-center">
            <InputForm />{" "}
          </div>
        </div> */}

        {isLoading && <p className="col-span-4 text-center">Cargando...</p>}
        {error && (
          <div className="col-span-4 text-center">
            Ha habido un error, recarga la página.
          </div>
        )}
        {active.hogar && (isOwner || isAdmin) && (
          <HogarMembers
            dataHogar={dataHogar}
          />
        )}

        {active.productos && (
          <>
            <div
              className={`flex w-full flex-row items-center gap-2 ${
                active.hogar && "hidden"
              }`}
            >
              <InputGeneral
                placeholder="Nombre del Pro..."
                id="nameFindItemMobile"
                name="nameFindItemMobile"
                value={productSearchValue}
                onChange={(event) => setProductSearchValue(event.target.value)}
              />
              <button
                type="button"
                onClick={onSubmitClearProductSearch}
                aria-label="Limpiar búsqueda"
                title="Limpiar búsqueda"
                className="h-12 shrink-0 rounded-lg border border-amber-200 bg-white px-4 text-sm font-bold text-amber-600 shadow-sm transition hover:bg-amber-50 hover:text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200"
              >
                Borrar
              </button>
            </div>
            <div className="flex w-full flex-col gap-3">
              {isLoadingParamsMutateItem && itemRows.length === 0 && (
                <div className="md:col-span-2">
                  <ListSkeleton rows={4} />
                </div>
              )}
              {itemRows.map((item, i) => {
                return (
                  <CardItem
                    key={i}
                    data={item}
                    active={active}
                    editClick={() => {
                      setModalEditItem(true);
                      setDataEdit(item);
                    }}
                    onImageClick={() => {
                      setModalEditItemImage(true);
                      setDataEdit(item);
                    }}
                  />
                );
              })}
            </div>
            <div
              className={`bottom-5 right-5 z-40 ${
                itemRows.length < 3 ? "static" : "fixed"
              } ${itemRows.length < 6 ? "md:static" : "md:fixed"} ${
                itemRows.length < 9 ? "lg:static" : "lg:fixed"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                {(isOwner || isAdmin) && (
                  <>
                    <ButtonSecondary
                      data-tour="product-import"
                      className="rounded-full bg-white shadow-lg"
                      disabled={!isOnline}
                      title={
                        isOnline
                          ? "Importar productos"
                          : "Importar productos necesita conexión a internet"
                      }
                      onClick={() => {
                        if (requireOnline("Importar productos necesita conexión a internet")) {
                          setModalImportItems(true);
                        }
                      }}
                    >
                      Importar productos
                    </ButtonSecondary>
                    <ButtonSecondary
                      type="button"
                      data-tour="product-chatgpt"
                      className="rounded-full bg-white shadow-lg"
                      onClick={onCopyProductsForChatGpt}
                    >
                      <span className="flex items-center justify-center gap-2">
                        <MdContentCopy /> Copiar para ChatGPT
                      </span>
                    </ButtonSecondary>
                  </>
                )}
                <ButtonGeneral
                  data-tour="product-create"
                  className="flex items-center gap-2 bg-[color:var(--color-primary)] text-white px-4 py-2 rounded-full shadow-lg hover:bg-blue-600"
                  disabled={!isOnline}
                  title={
                    isOnline
                      ? "Crear producto"
                      : "Crear productos necesita conexión a internet"
                  }
                  onClick={() => {
                    if (requireOnline("Crear productos necesita conexión a internet")) {
                      setModalCreateItem(true);
                    }
                  }}
                  children={
                    <>
                      <svg
                        className="w-6 h-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M12 6v12M6 12h12"
                        />
                      </svg>
                      <span>Crear un Producto</span>
                    </>
                  }
                />
              </div>
            </div>
            <Pagination
              elementParams={elementParams}
              setElementParams={setElementParams}
              dataParamsMutate={dataParamsMutateItem}
            />
          </>
        )}

        {active.listas && (
          <>
            <div
              className={`flex w-full flex-row items-center gap-2 ${
                active.hogar && "hidden"
              }`}
            >
              <InputGeneral
                placeholder="Nombre de la List..."
                id="titleFindListMobile"
                name="titleFindListMobile"
                value={listSearchValue}
                onChange={(event) => setListSearchValue(event.target.value)}
              />
              <button
                type="button"
                onClick={onSubmitClearListSearch}
                aria-label="Limpiar búsqueda"
                title="Limpiar búsqueda"
                className="h-12 shrink-0 rounded-lg border border-amber-200 bg-white px-4 text-sm font-bold text-amber-600 shadow-sm transition hover:bg-amber-50 hover:text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200"
              >
                Borrar
              </button>
            </div>
            <div className="grid md:grid-cols-2 md:gap-10 gap-5">
              {isLoadingParamsMutateList && listRows.length === 0 && (
                <div className="md:col-span-2">
                  <ListSkeleton rows={4} />
                </div>
              )}
              {sortListsForHome(listRows).map((item) => {
                return (
                  <CardList
                    key={item.id}
                    data={item}
                    onListCreated={() => {
                      mutateFilterParamsList(elementParams);
                    }}
                    // active={active}
                    // editClick={() => {
                    //   setModalEditItem(true);
                    //   setDataEdit(item);
                    // }}
                  />
                );
              })}
            </div>
            <div
              className={`bottom-5 right-5 z-40 ${
                listRows.length < 3 ? "static" : "fixed"
              } ${listRows.length < 9 ? "md:static" : "md:fixed"} ${
                listRows.length < 12 ? "lg:static" : "lg:fixed"
              }`}
            >
              <ButtonGeneral
                data-tour="list-create"
                className="flex items-center gap-2 bg-[color:var(--color-primary)] text-white px-4 py-2 rounded-full shadow-lg hover:bg-blue-600"
                disabled={!isOnline}
                title={
                  isOnline
                    ? "Crear lista"
                    : "Crear listas necesita conexión a internet"
                }
                onClick={() => {
                  if (requireOnline("Crear listas necesita conexión a internet")) {
                    setModalCreateList(true);
                  }
                }}
                children={
                  <>
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 6v12M6 12h12"
                      />
                    </svg>
                    <span>Crear una Lista</span>
                  </>
                }
              />
            </div>
            <Pagination
              elementParams={elementParams}
              setElementParams={setElementParams}
              dataParamsMutate={dataParamsMutateList}
            />
          </>
        )}

        {modalCreateList && (
          <ModalList
            onClickClosed={() => {
              setModalCreateList(false);
              mutateFilterParamsList(elementParams);
            }}
            id_home={hogar_id}
          />
        )}
        {modalCreateItem && (
          <ModalItem
            onClickClosed={() => {
              setModalCreateItem(false);
              mutateFilterParamsItem(elementParams);
            }}
          />
        )}
        {modalEditItem && (
          <ModalItem
            onClickClosed={() => {
              setModalEditItem(false);
              mutateFilterParamsItem(elementParams);
            }}
            data={dataEdit}
          />
        )}
        {modalEditItemImage && (
          <ModalItem
            imageOnly
            onClickClosed={() => {
              setModalEditItemImage(false);
              mutateFilterParamsItem(elementParams);
            }}
            data={dataEdit}
          />
        )}
        {modalImportItems && (
          <ModalImportItems
            currentHomeId={hogar_id}
            currentHomeName={dataHogar?.name}
            onClickClosed={() => {
              setModalImportItems(false);
            }}
            onImported={() => {
              mutateFilterParamsItem(elementParams);
            }}
          />
        )}
        {modalDeleteHogar && (
          <>
            {isOwner && otherMembers.length > 0 ? (
              <div className="fixed inset-0 bg-[color:var(--color-primary)]/10 backdrop-blur-sm z-60 flex items-center justify-center px-4">
                <div className="w-full max-w-md bg-[color:var(--color-background-object)] rounded-lg shadow-lg p-6 flex flex-col gap-5">
                  <div className="text-center">
                    <h2 className="text-xl font-bold">
                      ¿Qué quieres hacer con {dataHogar?.name}?
                    </h2>
                    <p className="mt-2 text-sm text-gray-600">
                      Puedes borrar el hogar para todos o hacer propietario a
                      otra persona y salir tú del hogar.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-semibold text-gray-700">
                      Nuevo propietario
                    </label>
                    <select
                      value={selectedNewOwnerMemberId}
                      onChange={(event) => setNewOwnerMemberId(event.target.value)}
                      className="h-12 w-full rounded-lg border border-gray-200 bg-white px-4 text-gray-900 outline-none focus:border-(--color-primary) focus:ring-1 focus:ring-(--color-primary)"
                    >
                      {otherMembers.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.user.name} - {member.user.email}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                    <ButtonSecondary
                      type="button"
                      onClick={() => {
                        setModalDeleteHogar(false);
                        setNewOwnerMemberId("");
                      }}
                    >
                      Cancelar
                    </ButtonSecondary>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <ButtonGeneral
                        type="button"
                        className="bg-red-500 hover:bg-red-600"
                        onClick={() => {
                          onSubmitDteleteHogar();
                        }}
                      >
                        Borrar hogar
                      </ButtonGeneral>
                      <ButtonGeneral
                        type="button"
                        loading={mutationTransferOwner.isPending}
                        onClick={() => {
                          mutationTransferOwner.mutate(
                            selectedNewOwnerMemberId
                          );
                        }}
                      >
                        Hacer propietario y salir
                      </ButtonGeneral>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <ModalGeneral
                titulo={`Borrar el hogar ${dataHogar?.name}`}
                text="Se borran todos las listas y los demas miembros no podran acceder nunca mas, se perderan todos los datos."
                textBtnGreen="Cancelar"
                textBtnRed="Borrar"
                onClickGreen={() => {
                  setModalDeleteHogar(false);
                }}
                onClickRed={() => {
                  onSubmitDteleteHogar();
                }}
              />
            )}
          </>
        )}
        {modalMember && (
          <ModalGeneral
            titulo={`Salir de ${dataHogar?.name}`}
            text="No podras acceder a las lista de este hogar."
            textBtnGreen="Cancelar"
            textBtnRed="Salir"
            onClickGreen={() => {
              setModalMember(false);
            }}
            onClickRed={() => {
              const myMember = dataHogar.members.filter(
                (member) => member.user_id === userContext.id
              );
              if (myMember[0].id) {
                navigate("/home");
              }
              mutationDeleteMember.mutate(myMember[0].id);
            }}
          />
        )}
        {modalEditHogar && (
          <ModalEditHogar
            name={dataHogar?.name}
            image={dataHogar?.image}
            hogar_id={dataHogar?.id}
            clickClose={() => {
              setModalEditHogar(false);
            }}
          />
        )}
      </main>
    </>
  );
}
