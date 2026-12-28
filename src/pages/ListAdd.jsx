import { useNavigate, useParams, useSearchParams } from "react-router";
import CardItemList from "../components/Cards/CardItemList";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteItemList,
  deleteList,
  getAllItemList,
  getListHome,
  updateItemList,
  updateList,
} from "../api/list";
import LoadMore from "../components/Pagination/LoadMore";
import { useEffect, useState } from "react";
import ModalItemAdd from "../components/Modal/ModalItemAdd";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { FiChevronLeft, FiEdit2, FiMoreHorizontal } from "react-icons/fi";
import SearchField from "../components/Input/SearchField";
import ModalGeneral from "../components/Modal/ModalGeneral";
import { MdOutlineShoppingCartCheckout } from "react-icons/md";
import { getPaginatedRows, getPaginationMeta } from "../utils/pagination";
import ModalItem from "../components/Modal/ModalItem";
import { ListSkeleton } from "../components/Skeleton/Skeleton";
import ModalImportListText from "../components/Modal/ModalImportListText";
import { MdAdd, MdContentPaste, MdDeleteOutline } from "react-icons/md";
import { getPendingShoppingItems } from "../utils/shoppingCompletion";
import { CATEGORY_LABELS } from "../constants/categories";
import "../components/Shopping/ShoppingLook.css";

const STEP = 30;

export default function ListAdd() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { hogar_id, list_id } = useParams();
  const [modalCreateItem, setModalCreateItem] = useState(false);
  const [modalImportText, setModalImportText] = useState(false);
  const [modalDeleteList, setModalDeleteList] = useState(false);
  const [itemToEdit, setItemToEdit] = useState(null);
  const [itemImageToEdit, setItemImageToEdit] = useState(null);
  const [editingRows, setEditingRows] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchValue, setSearchValue] = useState(searchParams.get("name") || "");
  const [lastItemsData, setLastItemsData] = useState(null);
  const [elementParams, setElementParams] = useState({
    page: 1,
    pageSize: STEP,
    name: searchParams.get("name") || "",
    category: searchParams.get("category") || "",
  });

  // console.log(hogar_id, list_id);

  const {
    handleSubmit: handleSubmitList,
    register: registerList,
    reset: resetList,
    formState: { errors: errorsList },
  } = useForm();

  const { data: dataHomeLists } = useQuery({
    queryKey: ["getListHome", hogar_id],
    queryFn: () => getListHome(hogar_id),
  });

  const {
    data: dataList,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["getListAdd", list_id],
    queryFn: () => {
      return getAllItemList({ ...elementParams, id_list: list_id });
    },
  });

  const {
    mutate: mutateFilterParamsList,
    data: dataParamsMutateList,
    isPending: isLoadingParamsMutate,
    // error: errorParamsMutate,
  } = useMutation({
    mutationFn: (params) => getAllItemList({ ...params, id_list: list_id }),
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        // Mientras llega la siguiente respuesta se sigue viendo esta (sin parpadeo).
        setLastItemsData(data);
      }
      queryClient.invalidateQueries();
    },
  });

  const mutationUpdateItemList = useMutation({
    mutationFn: updateItemList,
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message || "Producto actualizado correctamente");
        mutateFilterParamsList(elementParams);
      }
    },
  });

  const mutationDeleteItemList = useMutation({
    mutationFn: deleteItemList,
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message || "Producto eliminado correctamente");
        queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
        mutateFilterParamsList(elementParams);
      }
    },
  });

  const mutationUpdateList = useMutation({
    mutationFn: updateList,
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message || "Lista actualizada correctamente");
        queryClient.invalidateQueries();
      }
    },
  });

  const mutationDeleteList = useMutation({
    mutationFn: deleteList,
    onSuccess: (data) => {
      if (data.success === false) {
        toast.error(data.message);
      } else {
        toast.success(data.message || "Lista eliminada correctamente");
        navigate(`/hogar/${hogar_id}`);
      }
    },
  });

  useEffect(() => {
    setSearchParams(elementParams, { replace: true });
    mutateFilterParamsList(elementParams);
    // console.log(elementParams);
  }, [elementParams, mutateFilterParamsList, setSearchParams]);

  useEffect(() => {
    const searchTimer = setTimeout(() => {
      const nextName = searchValue.trim();

      setElementParams((prev) => {
        if (prev.name === nextName) return prev;

        return {
          ...prev,
          page: 1,
          pageSize: STEP,
          name: nextName,
        };
      });
    }, 250);

    return () => clearTimeout(searchTimer);
  }, [searchValue]);

  const onSubmitClearParams = () => {
    setSearchValue("");
    setElementParams({
      page: 1,
      pageSize: STEP,
      name: "",
      category: "",
    });
  };

  const currentList = dataHomeLists?.data?.lists?.find(
    (list) => list.id === list_id
  );

  useEffect(() => {
    if (currentList?.title) {
      resetList({ title: currentList.title });
    }
  }, [currentList?.title, resetList]);

  const onSubmitUpdateList = (data) => {
    mutationUpdateList.mutate({
      list_id,
      title: data.title,
    });
  };

  if (isLoading) {
    return <ListSkeleton />;
  }
  if (error || dataList?.success === false) {
    return (
      <p className="text-center">Ha habido un error, recarga la página.</p>
    );
  }

  // console.log(dataParamsMutateList)
  const paginationSource = dataParamsMutateList || lastItemsData || dataList;
  const hasMoreItems = Boolean(getPaginationMeta(paginationSource).hasNextPage);
  const currentItems = getPaginatedRows(paginationSource);
  const existingItemListsByItemId = new Map();
  getPendingShoppingItems([...(currentList?.itemsList || []), ...(currentItems || [])]).forEach(
    (itemList) => {
      const itemId = itemList.item_id || itemList.item?.id;
      if (!itemId) return;

      existingItemListsByItemId.set(itemId, itemList);
    }
  );
  const existingItemLists = Array.from(existingItemListsByItemId.values());
  const existingItemIds = existingItemLists.map(
    (itemList) => itemList.item_id || itemList.item?.id
  );

  const listCount = currentList?.itemsList?.length ?? currentItems.length;
  const listCategories = [...new Set((currentList?.itemsList || currentItems).flatMap((row) => row.item?.categories || []))]
    .filter((value) => CATEGORY_LABELS[value]);
  const saveTitleIfChanged = (event) => {
    const title = event.target.value.trim();
    if (!title || title === currentList?.title) return;
    handleSubmitList(onSubmitUpdateList)();
  };

  return (
    <div className="notapp-preparation-page rd-page">
      <div className="rd-topbar">
        <button type="button" className="rd-back" onClick={() => navigate(`/hogar/${hogar_id}`)}><FiChevronLeft aria-hidden="true" />Listas</button>
        <div className="rd-topbar-actions">
          <details className="rd-menu">
            <summary className="rd-icon-btn" aria-label="Más opciones de la lista" title="Más opciones"><FiMoreHorizontal aria-hidden="true" /></summary>
            <div className="rd-menu-panel">
              <button type="button" onClick={(event) => { event.currentTarget.closest("details").open = false; setModalImportText(true); }}>Pegar lista<MdContentPaste aria-hidden="true" /></button>
              <button type="button" className="is-danger" onClick={(event) => { event.currentTarget.closest("details").open = false; setModalDeleteList(true); }}>Eliminar lista<MdDeleteOutline aria-hidden="true" /></button>
            </div>
          </details>
          {currentItems?.length > 0 && <button type="button" data-tour="list-edit" className="rd-text-btn" aria-pressed={editingRows} onClick={() => setEditingRows((value) => !value)}>{editingRows ? "Listo" : "Editar"}</button>}
          <button type="button" data-tour="shopping-start" className="rd-text-btn" onClick={() => navigate(`/hogar/${hogar_id}/${list_id}/do`)}><MdOutlineShoppingCartCheckout aria-hidden="true" />Comprar</button>
        </div>
      </div>

      <form className="rd-title-edit" onSubmit={(event) => { event.preventDefault(); event.target.querySelector("input")?.blur(); }}>
        <label className="sr-only" htmlFor="preparation-list-title">Nombre de la lista</label>
        <input id="preparation-list-title" className="rd-title-input" placeholder="Nombre de la lista" enterKeyHint="done" {...registerList("title", { required: true, onBlur: saveTitleIfChanged })} />
        <FiEdit2 aria-hidden="true" />
      </form>
      {errorsList.title ? <p className="rd-sub" style={{ color: "var(--rd-red)" }}>El nombre de la lista es obligatorio</p> : <p className="rd-sub">{listCount} {listCount === 1 ? "producto" : "productos"} · el nombre se guarda solo</p>}

      <SearchField id="name" value={searchValue} onChange={setSearchValue} onClear={onSubmitClearParams} placeholder="Buscar en la lista" />
      {listCategories.length > 1 && (
        <div className="rd-chips" role="group" aria-label="Filtrar por categoría">
          <button type="button" className="rd-chip" aria-pressed={!elementParams.category} onClick={() => setElementParams((prev) => ({ ...prev, page: 1, pageSize: STEP, category: "" }))}>Todas</button>
          {listCategories.map((value) => <button type="button" key={value} className="rd-chip" aria-pressed={elementParams.category === value} onClick={() => setElementParams((prev) => ({ ...prev, page: 1, pageSize: STEP, category: prev.category === value ? "" : value }))}>{CATEGORY_LABELS[value]}</button>)}
        </div>
      )}
      {currentItems?.length === 0 && !isLoadingParamsMutate && <p className="rd-empty">{elementParams.name || elementParams.category ? "No hay productos con esos filtros." : "Esta lista todavía no tiene productos. Añade el primero con «Añadir producto»."}</p>}
      {isLoadingParamsMutate && currentItems.length === 0 && <ListSkeleton rows={4} />}

      {currentItems?.length > 0 && (
        <div className="rd-group" style={{ "--rd-indent": editingRows ? "112px" : "76px" }}>
          {currentItems.map((data) => (
            <CardItemList
              dataProv={data}
              type="add"
              editing={editingRows}
              key={data.id}
              loading={mutationUpdateItemList.isPending || mutationDeleteItemList.isPending}
              onDelete={(itemList) => mutationDeleteItemList.mutate(itemList.id)}
              onEdit={(item) => setItemToEdit(item)}
              onImageClick={(item) => setItemImageToEdit(item)}
              onQuantityChange={(itemList, quantity) => mutationUpdateItemList.mutate({ item_list_id: itemList.id, quantity })}
            />
          ))}
        </div>
      )}

      <div className="rd-toolbar">
        <button type="button" className="rd-btn gray" data-tour="list-import-text" onClick={() => setModalImportText(true)}><MdContentPaste aria-hidden="true" />Pegar lista</button>
        <button type="button" className="rd-btn fill wide" data-tour="list-add-product" onClick={() => setModalCreateItem(true)}><MdAdd aria-hidden="true" />Añadir producto</button>
      </div>
      {currentItems?.length > 0 && <p className="rd-hint">{editingRows ? "Toca «−» para quitar un producto o «Editar» para cambiar su nombre, foto o categoría." : "Toca un producto para editarlo, o pulsa «Editar» arriba para quitar varios."}</p>}

      <LoadMore hasMore={hasMoreItems} loading={isLoadingParamsMutate} onMore={() => setElementParams((prev) => ({ ...prev, page: 1, pageSize: (Number(prev.pageSize) || STEP) + STEP }))} label="Ver más productos" />
      {modalCreateItem && (
        <ModalItemAdd
          hogar_id={hogar_id}
          list_id={list_id}
          initialSearch={searchValue}
          existingItemIds={existingItemIds}
          onItemAdded={() => {
            queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
            mutateFilterParamsList(elementParams);
          }}
          onClickClosed={() => {
            setModalCreateItem(false);
          }}
        />
      )}
      {modalImportText && (
        <ModalImportListText
          hogar_id={hogar_id}
          homeName={dataHomeLists?.data?.name}
          list_id={list_id}
          existingItemIds={existingItemIds}
          existingItemLists={existingItemLists}
          onImportFinished={() => {
            queryClient.invalidateQueries({ queryKey: ["getListHome", hogar_id] });
            mutateFilterParamsList(elementParams);
          }}
          onClickClosed={() => {
            setModalImportText(false);
          }}
        />
      )}
      {itemToEdit && (
        <ModalItem
          data={itemToEdit}
          onClickClosed={() => {
            setItemToEdit(null);
            mutateFilterParamsList(elementParams);
          }}
        />
      )}
      {itemImageToEdit && (
        <ModalItem
          data={itemImageToEdit}
          imageOnly
          onClickClosed={() => {
            setItemImageToEdit(null);
            mutateFilterParamsList(elementParams);
          }}
        />
      )}
      {modalDeleteList && (
        <ModalGeneral
          titulo={`Eliminar ${currentList?.title || "esta lista"}`}
          text="Se eliminarán todos los productos de esta lista. Esta acción no se puede deshacer."
          textBtnGreen="Cancelar"
          textBtnRed="Eliminar"
          onClickGreen={() => setModalDeleteList(false)}
          onClickRed={() => {
            mutationDeleteList.mutate(list_id);
          }}
        />
      )}
    </div>
  );
}
