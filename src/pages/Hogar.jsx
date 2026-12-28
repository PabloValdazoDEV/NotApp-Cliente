import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { FaUserGroup } from "react-icons/fa6";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getHome, deleteHome } from "../api/home";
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
import LoadMore from "../components/Pagination/LoadMore";
import PhotoViewer from "../components/Modal/PhotoViewer";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import ModalEditHogar from "../components/Modal/ModalEditHogar";
import HogarMembers from "./HogarMembers";
import ModalImportItems from "../components/Modal/ModalImportItems";
import { currentLimit, getPaginatedRows, getPaginationMeta, nextLimit } from "../utils/pagination";
import { ListSkeleton, PageSkeleton } from "../components/Skeleton/Skeleton";
import { CATEGORY_LABELS } from "../constants/categories";
import { SUPERMARKET_LABELS } from "../constants/supermarkets";
import { MdContentCopy } from "react-icons/md";
import { readOfflineCache, writeOfflineCache } from "../utils/offlineStorage";
import useOnlineStatus from "../hooks/useOnlineStatus";
import { getShoppingSummary, isShoppingComplete } from "../utils/shoppingCompletion";
import { MdOutlineHome } from "react-icons/md";
import { FiChevronDown, FiChevronLeft, FiEdit2, FiLogOut, FiMoreHorizontal, FiPlus, FiTrash2, FiUpload } from "react-icons/fi";
import SearchField from "../components/Input/SearchField";
import "./Hogar.css";
import ModalFrame from "../components/Modal/ModalFrame";
import { copyTextToClipboard } from "../utils/clipboard";
import { buildProductsExportPrompt } from "../utils/chatgpt";
import MenuV2 from "./MenuV2";

const LIST_STEP = 20;
const ITEM_STEP = 30;

const getListStatus = (list) => {
  const itemsList = list.itemsList || [];
  return {
    isComplete: isShoppingComplete(itemsList),
    createdAt: new Date(list.createdAt || 0).getTime(),
  };
};

// Una lista está terminada cuando está completa y no falta decidir qué hacer con lo que no se compró.
const isListDone = (list) => {
  const items = list.itemsList || [];
  if (!items.length || !isShoppingComplete(items)) return false;
  return getShoppingSummary(items).missing === 0 || Boolean(list.listCheck) || Boolean(list.has_not_found_copy) || Boolean(list.not_found_copy_list_id);
};

// Productos agrupados por su primera letra, como en Contactos.
const groupByLetter = (rows = []) => {
  const groups = new Map();
  for (const row of rows) {
    const letter = (row.name || "#").trim().charAt(0).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase() || "#";
    const key = /[A-ZÑ]/.test(letter) ? letter : "#";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.entries()];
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
    supermarket: searchParams.get("supermarket") || "",
  });
  const [modalDeleteHogar, setModalDeleteHogar] = useState(false);
  const [modalCreateItem, setModalCreateItem] = useState(false);
  const [modalEditItem, setModalEditItem] = useState(false);
  const [modalEditItemImage, setModalEditItemImage] = useState(false);
  const [modalMember, setModalMember] = useState(false);
  const [modalCreateList, setModalCreateList] = useState(null);
  const [modalEditHogar, setModalEditHogar] = useState(false);
  const [modalImportItems, setModalImportItems] = useState(false);
  const [exportText, setExportText] = useState("");
  const [dataEdit, setDataEdit] = useState({});
  const [isOwner, setIsOwner] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [newOwnerMemberId, setNewOwnerMemberId] = useState("");
  const [active, setActive] = useState({
    hogar: elementParams.element === "hogar",
    productos: elementParams.element === "productos" ? true : false,
    listas: elementParams.element === "lista" ? true : false,
    menu: elementParams.element === "menu",
  });
  const [productSearchValue, setProductSearchValue] = useState(
    searchParams.get("name") || ""
  );
  const [listSearchValue, setListSearchValue] = useState(
    searchParams.get("title") || ""
  );
  const [listLimit, setListLimit] = useState({ key: "", n: LIST_STEP });
  const [itemLimit, setItemLimit] = useState({ key: "", n: ITEM_STEP });
  const [showDoneLists, setShowDoneLists] = useState(false);
  const [homePhotoOpen, setHomePhotoOpen] = useState(false);

  const setHogarSection = useCallback((section) => {
    setProductSearchValue("");
    setListSearchValue("");
    const nextActive = {
      hogar: section === "hogar",
      productos: section === "productos",
      listas: section === "lista",
      menu: section === "menu",
    };

    setActive(nextActive);
    setElementParams({
      element: ["lista", "productos", "menu"].includes(section) ? section : "hogar",
      page: 1,
      name: "",
      title: "",
      category: "",
      supermarket: "",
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
    onSuccess: (response) => {
      if (response?.success === false || response?.data?.success === false) {
        toast.error(response?.message || response?.data?.message || "No se ha podido eliminar el hogar");
        return;
      }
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
        setModalMember(false);
        navigate("/home");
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
      const membership = dataHogar.members.find(
        (member) => member.user_id === userContext.id
      );
      setIsOwner(membership?.role === "OWNER");
      setIsAdmin(membership?.role === "ADMIN");
    }
  }, [dataHogar, userContext]);

  // La barra de abajo cambia de sección cambiando ?element= en la dirección.
  const urlElement = searchParams.get("element") || "lista";
  const lastUrlElement = useRef(urlElement);
  useEffect(() => {
    if (urlElement === lastUrlElement.current) return;
    lastUrlElement.current = urlElement;
    if (urlElement !== elementParams.element) setHogarSection(urlElement);
  }, [urlElement, elementParams.element, setHogarSection]);

  useEffect(() => {
    const setTourSection = (event) => {
      if (["hogar", "lista", "productos", "menu"].includes(event.detail)) {
        setHogarSection(event.detail);
      }
    };

    window.addEventListener("notapp:tour:set-home-section", setTourSection);

    return () => {
      window.removeEventListener("notapp:tour:set-home-section", setTourSection);
    };
  }, [setHogarSection]);

  // Listas y productos del hogar. Se piden con useQuery para que, al refrescar,
  // se sigan viendo los datos anteriores hasta que lleguen los nuevos (sin parpadeo).
  const listKey = elementParams.title;
  const listPageSize = currentLimit(listLimit, listKey, LIST_STEP);
  const {
    data: dataParamsMutateList,
    isLoading: isLoadingParamsMutateList,
    isPlaceholderData: listsLoadingMore,
    error: listsError,
    refetch: refetchLists,
  } = useQuery({
    queryKey: ["homeLists", hogar_id, listKey, listPageSize],
    enabled: active.listas,
    placeholderData: keepPreviousData,
    refetchInterval: active.listas ? 6000 : false,
    refetchIntervalInBackground: false,
    retry: 1,
    queryFn: async () => {
      const response = await filterParamsList({ page: 1, pageSize: listPageSize, title: listKey, id_home: hogar_id });
      if (response?.success === false) throw new Error(response.message || "No se han podido cargar las listas");
      return response;
    },
  });

  const itemKey = [elementParams.name, elementParams.category, elementParams.supermarket].join("|");
  const itemPageSize = currentLimit(itemLimit, itemKey, ITEM_STEP);
  const {
    data: dataParamsMutateItem,
    isLoading: isLoadingParamsMutateItem,
    isPlaceholderData: itemsLoadingMore,
    error: itemsError,
    refetch: refetchItems,
  } = useQuery({
    queryKey: ["homeItems", hogar_id, itemKey, itemPageSize],
    enabled: active.productos,
    placeholderData: keepPreviousData,
    retry: 1,
    queryFn: async () => {
      const response = await filterParamsItems({ page: 1, pageSize: itemPageSize, name: elementParams.name, category: elementParams.category, supermarket: elementParams.supermarket, id_home: hogar_id });
      if (response?.success === false) throw new Error(response.message || "No se han podido cargar los productos");
      return response;
    },
  });

  useEffect(() => {
    if (listsError && navigator.onLine) toast.error(listsError.message, { id: "home-lists-error" });
  }, [listsError]);
  useEffect(() => {
    if (itemsError && navigator.onLine) toast.error(itemsError.message, { id: "home-items-error" });
  }, [itemsError]);

  useEffect(() => {
    setSearchParams(elementParams, { replace: true });
  }, [elementParams, setSearchParams]);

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
      category: "",
      supermarket: "",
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
      toast.success("Productos copiados para tu IA");
    } catch {
      setExportText(buildProductsExportPrompt(dataHogar?.name, products));
      toast.error("Selecciona el texto para copiarlo");
    }
  };
  const onSubmitDteleteHogar = () => {
    if (requireOnline("Eliminar el hogar necesita conexión a internet")) mutationDeleteHogar.mutate(hogar_id);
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
  const useCachedHomeRows = !navigator.onLine || dataParamsMutateItem === undefined;
  const useCachedListRows = !navigator.onLine || dataParamsMutateList === undefined;
  const itemsHaveMore = !useCachedHomeRows && Boolean(getPaginationMeta(dataParamsMutateItem).hasNextPage);
  const listsHaveMore = !useCachedListRows && Boolean(getPaginationMeta(dataParamsMutateList).hasNextPage);
  const listsTotal = useCachedListRows ? null : Number(getPaginationMeta(dataParamsMutateList).total);
  const itemRows = useCachedHomeRows
    ? (dataHogar?.items || []).filter((item) =>
        (!elementParams.name || item.name?.toLocaleLowerCase("es").includes(elementParams.name.toLocaleLowerCase("es"))) &&
        (!elementParams.category || item.categories?.includes(elementParams.category)) &&
        (!elementParams.supermarket || elementParams.supermarket === "CUALQUIERA" || item.supermarket === elementParams.supermarket)
      )
    : itemRowsFromServer;
  const listRows = useCachedListRows
    ? (dataHogar?.lists || []).filter((list) => !elementParams.title || list.title?.toLocaleLowerCase("es").includes(elementParams.title.toLocaleLowerCase("es")))
    : listRowsFromServer;
  const homePlanBadge = getHomePlanBadge(dataHogar);
  const otherMembers =
    dataHogar?.members?.filter((member) => member.user_id !== userContext.id) ||
    [];
  const selectedNewOwnerMemberId = newOwnerMemberId || otherMembers[0]?.id || "";

  return (
    <>
      <main
        className="ux-home-page rd-home-page relative h-full flex flex-col items-stretch"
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
                placeholder="Buscar productos..."
                id="nameFindItem"
                {...register("nameFindItem")}
              />
            )}
            {active.listas && (
              <InputForm
                submitPrimary={handleSubmit(onSubmiFindList)}
                submitSecondary={onSubmitClearParams}
                placeholder="Buscar listas..."
                id="titleFindList"
                {...register("titleFindList")}
              />
            )}
          </div>
        </div> */}

        {/* {console.log(dataHogar)} */}
        <header className="ux-house-header">
          <div className="rd-topbar">
            <Link to="/home" className="rd-back rd-hide-mobile"><FiChevronLeft aria-hidden="true" />Hogares</Link>
            <div className="rd-topbar-actions">
              {active.listas && <button type="button" className="rd-icon-btn" data-tour="list-create" disabled={!isOnline} aria-label="Crear lista" title="Crear lista" onClick={() => { if (requireOnline("Crear listas necesita conexión a internet")) setModalCreateList(true); }}><FiPlus aria-hidden="true" /></button>}
              {active.productos && <button type="button" className="rd-icon-btn" data-tour="product-create" disabled={!isOnline} aria-label="Nuevo producto" title="Nuevo producto" onClick={() => { if (requireOnline("Crear productos necesita conexión a internet")) setModalCreateItem(true); }}><FiPlus aria-hidden="true" /></button>}
              <details className="rd-menu ux-house-manage">
                <summary className="rd-icon-btn" data-tour="hogar-manage" aria-label={`Más opciones de ${dataHogar.name}`} title="Más opciones"><FiMoreHorizontal aria-hidden="true" /></summary>
                <div className="rd-menu-panel">
                  {active.productos && (isOwner || isAdmin) && <>
                    <button type="button" data-tour="product-import" disabled={!isOnline} onClick={(event) => { if (requireOnline("Importar productos necesita conexión a internet")) { event.currentTarget.closest("details").open = false; setModalImportItems(true); } }}>Importar productos<FiUpload aria-hidden="true" /></button>
                    <button type="button" data-tour="product-chatgpt" onClick={(event) => { event.currentTarget.closest("details").open = false; onCopyProductsForChatGpt(); }}>Copiar para tu IA<MdContentCopy aria-hidden="true" /></button>
                    <hr />
                  </>}
                  {(isOwner || isAdmin) && <button type="button" onClick={(event) => { event.currentTarget.closest("details").open = false; setHogarSection("hogar"); }}>Miembros e invitaciones<FaUserGroup aria-hidden="true" /></button>}
                  {(isOwner || isAdmin) && <button type="button" disabled={!isOnline} onClick={(event) => { if (requireOnline("Editar el hogar necesita conexión a internet")) { event.currentTarget.closest("details").open = false; setModalEditHogar(true); } }}>Editar hogar<FiEdit2 aria-hidden="true" /></button>}
                  {isOwner ? <button type="button" className="is-danger" disabled={!isOnline} onClick={(event) => { if (requireOnline("Eliminar el hogar necesita conexión a internet")) { event.currentTarget.closest("details").open = false; setModalDeleteHogar(true); } }}>Eliminar hogar<FiTrash2 aria-hidden="true" /></button> : <button type="button" className="is-danger" disabled={!isOnline} onClick={(event) => { if (requireOnline("Salir del hogar necesita conexión a internet")) { event.currentTarget.closest("details").open = false; setModalMember(true); } }}>Salir del hogar<FiLogOut aria-hidden="true" /></button>}
                </div>
              </details>
            </div>
          </div>
          <div className="rd-house-title">
            {dataHogar.image ? <button type="button" className="rd-home-pic rd-home-pic-btn" aria-label={`Ver la foto de ${dataHogar.name}`} onClick={() => setHomePhotoOpen(true)}><img src={`https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_200/${dataHogar.image}`} alt="" /></button> : <span className="rd-home-pic"><MdOutlineHome aria-hidden="true" /></span>}
            <div>
              <h1 className="rd-large">{dataHogar.name}</h1>
              <p className="rd-sub">{dataHogar.members?.length || 0} {dataHogar.members?.length === 1 ? "miembro" : "miembros"} · {homePlanBadge.label === "Free" ? "Gratuito" : homePlanBadge.label}</p>
            </div>
          </div>
          <nav data-tour="hogar-tabs" className="ux-house-tabs" aria-label="Secciones del hogar">
            <button type="button" data-tour="hogar-lists-tab" className={active.listas ? "is-active" : ""} aria-pressed={active.listas} onClick={() => setHogarSection("lista")}>Listas</button>
            <button type="button" data-tour="hogar-products-tab" className={active.productos ? "is-active" : ""} aria-pressed={active.productos} onClick={() => setHogarSection("productos")}>Productos</button>
            <button type="button" data-tour="hogar-menu-tab" className={active.menu ? "is-active" : ""} aria-pressed={active.menu} onClick={() => setHogarSection("menu")}>Menú</button>
          </nav>
        </header>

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
        {active.menu && <MenuV2 embedded homeId={hogar_id} />}
        {active.hogar && (isOwner || isAdmin) && (
          <div className="ux-home-members"><HogarMembers dataHogar={dataHogar} /></div>
        )}

        {active.productos && (
          <>
            <SearchField id="nameFindItemMobile" value={productSearchValue} onChange={setProductSearchValue} onClear={onSubmitClearProductSearch} placeholder="Buscar productos" />
            <div className="rd-chips">
              <label className={`rd-chip rd-select-chip ${elementParams.category ? "is-set" : ""}`}>
                <span>{elementParams.category ? CATEGORY_LABELS[elementParams.category] : "Categoría"}</span><FiChevronDown aria-hidden="true" />
                <select aria-label="Filtrar por categoría" value={elementParams.category} onChange={(event) => setElementParams((params) => ({ ...params, page: 1, category: event.target.value }))}><option value="">Todas las categorías</option>{Object.entries(CATEGORY_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
              </label>
              <label className={`rd-chip rd-select-chip ${elementParams.supermarket ? "is-set" : ""}`}>
                <span>{elementParams.supermarket ? SUPERMARKET_LABELS[elementParams.supermarket] : "Supermercado"}</span><FiChevronDown aria-hidden="true" />
                <select aria-label="Filtrar por supermercado" value={elementParams.supermarket} onChange={(event) => setElementParams((params) => ({ ...params, page: 1, supermarket: event.target.value }))}><option value="">Todos los supermercados</option>{Object.entries(SUPERMARKET_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
              </label>
            </div>
            {isLoadingParamsMutateItem && itemRows.length === 0 && <ListSkeleton rows={4} />}
            {itemRows.length === 0 && !isLoadingParamsMutateItem && <p className="rd-empty">No hay productos que coincidan. Prueba otra búsqueda o crea un producto con «＋».</p>}
            {groupByLetter(itemRows).map(([letter, rows]) => (
              <section key={letter} aria-label={`Productos con la ${letter}`}>
                <h2 className="rd-group-title rd-letter">{letter}</h2>
                <div className="rd-group" style={{ "--rd-indent": "76px" }}>
                  {rows.map((item) => (
                    <CardItem
                      key={item.id}
                      data={item}
                      active={active}
                      editClick={() => { setModalEditItem(true); setDataEdit(item); }}
                      onImageClick={() => { setModalEditItemImage(true); setDataEdit(item); }}
                    />
                  ))}
                </div>
              </section>
            ))}
            <LoadMore hasMore={itemsHaveMore} loading={itemsLoadingMore} onMore={() => setItemLimit((state) => nextLimit(state, itemKey, ITEM_STEP))} label="Ver más productos" />
          </>
        )}

        {active.listas && (
          <>
            <SearchField id="titleFindListMobile" value={listSearchValue} onChange={setListSearchValue} onClear={onSubmitClearListSearch} placeholder="Buscar listas" />
            {isLoadingParamsMutateList && listRows.length === 0 && <ListSkeleton rows={3} />}
            {listRows.length === 0 && !isLoadingParamsMutateList && <p className="rd-empty">No hay listas que coincidan. Crea una con «＋».</p>}
            {(() => {
              const sorted = sortListsForHome(listRows);
              const done = sorted.filter(isListDone);
              const open = sorted.filter((list) => !isListDone(list));
              const refresh = () => refetchLists();
              // Si faltan listas por cargar, las que quedan son (casi siempre) terminadas.
              const doneCount = listsHaveMore && listsTotal ? Math.max(listsTotal - open.length, done.length) : done.length;
              const doneOpen = showDoneLists || Boolean(elementParams.title);
              return <>
                {open.length > 0 && <><h2 className="rd-group-title">En curso</h2><div className="rd-lists">{open.map((item) => <CardList key={item.id} data={item} onListCreated={refresh} />)}</div></>}
                {doneCount > 0 && (
                  <section className={`rd-accordion ${doneOpen ? "is-open" : ""}`}>
                    <button type="button" className="rd-accordion-head" aria-expanded={doneOpen} onClick={() => setShowDoneLists((value) => !value)}>
                      <span>Terminadas</span><span className="rd-accordion-count">{doneCount}</span><FiChevronDown aria-hidden="true" />
                    </button>
                    {doneOpen && done.length > 0 && <div className="rd-group" style={{ "--rd-indent": "58px" }}>{done.map((item) => <CardList key={item.id} data={item} compact onListCreated={refresh} />)}</div>}
                  </section>
                )}
                {(doneOpen || done.length === 0) && <LoadMore hasMore={listsHaveMore} loading={listsLoadingMore} onMore={() => setListLimit((state) => nextLimit(state, listKey, LIST_STEP))} label="Ver más listas" />}
              </>;
            })()}
          </>
        )}

        {homePhotoOpen && dataHogar.image && <PhotoViewer src={`https://res.cloudinary.com/${import.meta.env.VITE_NAME_CLOUDINARY}/image/upload/f_auto,q_auto,w_1400/${dataHogar.image}`} alt={`Foto de ${dataHogar.name}`} onClose={() => setHomePhotoOpen(false)} />}
        {exportText && <ModalFrame title="Copiar productos" onClose={() => setExportText("")} className="ux-house-export" footer={<ButtonSecondary onClick={() => setExportText("")}>Cerrar</ButtonSecondary>}><p>No se ha podido acceder al portapapeles. Selecciona el texto y cópialo para usarlo en tu IA.</p><textarea aria-label="Catálogo para copiar" readOnly value={exportText} onFocus={(event) => event.target.select()} /></ModalFrame>}
        {modalCreateList && (
          <ModalList
            onClickClosed={() => {
              setModalCreateList(false);
              refetchLists();
            }}
            id_home={hogar_id}
            onCreated={(list) => { if (list?.id) navigate(`/hogar/${hogar_id}/${list.id}/add`); }}
          />
        )}
        {modalCreateItem && (
          <ModalItem
            onClickClosed={() => {
              setModalCreateItem(false);
              refetchItems();
            }}
          />
        )}
        {modalEditItem && (
          <ModalItem
            onClickClosed={() => {
              setModalEditItem(false);
              refetchItems();
            }}
            data={dataEdit}
          />
        )}
        {modalEditItemImage && (
          <ModalItem
            imageOnly
            onClickClosed={() => {
              setModalEditItemImage(false);
              refetchItems();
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
              refetchItems();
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
              if (!requireOnline("Salir del hogar necesita conexión a internet")) return;
              const myMember = dataHogar.members.find((member) => member.user_id === userContext.id);
              if (!myMember?.id) { toast.error("No se ha encontrado tu pertenencia al hogar"); return; }
              mutationDeleteMember.mutate(myMember.id);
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
