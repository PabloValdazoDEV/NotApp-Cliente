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
import Pagination from "../components/Pagination/Pagination";
import { useEffect, useState } from "react";
import ButtonGeneral from "../components/Buttons/ButtonGeneral";
import ModalItemAdd from "../components/Modal/ModalItemAdd";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import ButtonSecondary from "../components/Buttons/ButtonSecondary";
import { IoArrowBack } from "react-icons/io5";
import InputGeneral from "../components/Input/InputGeneral";
import ModalGeneral from "../components/Modal/ModalGeneral";
import { MdOutlineShoppingCartCheckout } from "react-icons/md";
import { getPaginatedRows } from "../utils/pagination";
import ModalItem from "../components/Modal/ModalItem";
import { ListSkeleton } from "../components/Skeleton/Skeleton";
import ModalImportListText from "../components/Modal/ModalImportListText";
import { MdAdd, MdContentPaste, MdDeleteOutline, MdOutlineSave } from "react-icons/md";
import { getPendingShoppingItems } from "../utils/shoppingCompletion";
import { CATEGORY_LABELS } from "../constants/categories";
import "../components/Shopping/ShoppingLook.css";

export default function ListAdd() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { hogar_id, list_id } = useParams();
  const [modalCreateItem, setModalCreateItem] = useState(false);
  const [modalImportText, setModalImportText] = useState(false);
  const [modalDeleteList, setModalDeleteList] = useState(false);
  const [itemToEdit, setItemToEdit] = useState(null);
  const [itemImageToEdit, setItemImageToEdit] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchValue, setSearchValue] = useState(searchParams.get("name") || "");
  const [elementParams, setElementParams] = useState({
    page: Number(searchParams.get("page")) || 1,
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
        if (prev.name === nextName && prev.page === 1) return prev;

        return {
          ...prev,
          page: 1,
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
  const paginationSource = dataParamsMutateList || dataList;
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

  return (
    <div className="notapp-preparation-page">
      <header className="notapp-shopping-heading">
        <div className="notapp-shopping-title">
          <button type="button" className="notapp-shop-icon" onClick={() => navigate(`/hogar/${hogar_id}`)} aria-label="Volver al hogar"><IoArrowBack /></button>
          <div><h1>Preparar lista</h1><p>Añade productos y ajusta las cantidades.</p></div>
        </div>
        <ButtonGeneral data-tour="shopping-start" type="button" className="notapp-start-shopping" onClick={() => navigate(`/hogar/${hogar_id}/${list_id}/do`)}><MdOutlineShoppingCartCheckout aria-hidden="true" /><span>Comprar</span></ButtonGeneral>
      </header>

      <form
        className="notapp-preparation-name"
        onSubmit={handleSubmitList(onSubmitUpdateList)}
      >
        <div>
          <label className="sr-only" htmlFor="preparation-list-title">Nombre de la lista</label>
          <InputGeneral
            id="preparation-list-title"
            placeholder="Nombre de la lista"
            {...registerList("title", { required: true })}
          />
          {errorsList.title && (
            <p className="mt-1 text-xs text-red-500">
              El nombre de la lista es obligatorio
            </p>
          )}
        </div>
        <div className="notapp-preparation-name-buttons">
          <ButtonSecondary
            type="button"
            className="notapp-preparation-name-action text-red-500"
            aria-label="Eliminar lista"
            title="Eliminar lista"
            children={<MdDeleteOutline aria-hidden="true" />}
            onClick={() => setModalDeleteList(true)}
          />
          <ButtonGeneral
            type="submit"
            loading={mutationUpdateList.isPending}
            children={<MdOutlineSave aria-hidden="true" />}
            ariaLabel="Guardar nombre de la lista"
            title="Guardar nombre de la lista"
            className="notapp-preparation-name-action"
          />
        </div>
      </form>

      <div className="flex w-full flex-row items-center gap-2">
        <InputGeneral
          placeholder="Buscar producto…"
          aria-label="Buscar producto en la lista"
          id="name"
          name="name"
          value={searchValue}
          onChange={(event) => setSearchValue(event.target.value)}
        />
        <button
          type="button"
          onClick={onSubmitClearParams}
          aria-label="Limpiar búsqueda"
          title="Limpiar búsqueda"
          className="notapp-clear-preparation-search"
        >
          Limpiar
        </button>
      </div>

      <label className="notapp-preparation-category"><span>Categoría</span><select value={elementParams.category} onChange={(event) => setElementParams((prev) => ({ ...prev, page: 1, category: event.target.value }))}><option value="">Todas las categorías</option>{Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      {currentItems?.length === 0 && <p className="notapp-shopping-empty">{elementParams.name || elementParams.category ? "No hay productos con esos filtros." : "Esta lista todavía no tiene productos."}</p>}

      <div className="flex w-full flex-col gap-3">
        {isLoadingParamsMutate && currentItems.length === 0 && (
          <div className="md:col-span-2">
            <ListSkeleton rows={4} />
          </div>
        )}
        {currentItems?.map((data) => (
          <CardItemList
            dataProv={data}
            type="add"
            key={data.id}
            loading={
              mutationUpdateItemList.isPending || mutationDeleteItemList.isPending
            }
            onDelete={(itemList) => {
              mutationDeleteItemList.mutate(itemList.id);
            }}
            onEdit={(item) => {
              setItemToEdit(item);
            }}
            onImageClick={(item) => {
              setItemImageToEdit(item);
            }}
            onQuantityChange={(itemList, quantity) => {
              mutationUpdateItemList.mutate({
                item_list_id: itemList.id,
                quantity,
              });
            }}
          />
        ))}
      </div>

      <div className="notapp-preparation-actions-bar">
        <ButtonSecondary type="button" data-tour="list-import-text" onClick={() => setModalImportText(true)}><span className="flex items-center gap-2"><MdContentPaste aria-hidden="true" /> Pegar lista</span></ButtonSecondary>
        <ButtonGeneral data-tour="list-add-product" type="button" onClick={() => setModalCreateItem(true)}><span className="flex items-center gap-2"><MdAdd aria-hidden="true" /> Añadir producto</span></ButtonGeneral>
      </div>

      <Pagination
        elementParams={elementParams}
        setElementParams={setElementParams}
        dataParamsMutate={paginationSource}
      />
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
