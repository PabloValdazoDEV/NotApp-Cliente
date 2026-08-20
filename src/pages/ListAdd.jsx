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
import { MdContentPaste } from "react-icons/md";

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
  }, [elementParams]);

  useEffect(() => {
    setSearchParams(elementParams, { replace: true });
  }, []);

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
  if (error || dataList.success === false) {
    return (
      <p className="text-center">Ha habido un error, recarga la página.</p>
    );
  }

  // console.log(dataParamsMutateList)
  const paginationSource = dataParamsMutateList || dataList;
  const currentItems = getPaginatedRows(paginationSource);
  const currentItemsCount = currentItems.length;
  const existingItemListsByItemId = new Map();
  [...(currentList?.itemsList || []), ...(currentItems || [])].forEach(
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
    <div className="flex flex-col justify-center items-center gap-5">
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ButtonSecondary
            className="w-fit px-3"
            onClick={() => navigate(`/hogar/${hogar_id}`)}
            children={
              <span className="flex items-center gap-2">
                <IoArrowBack /> Volver
              </span>
            }
          />
          <h1 className="text-2xl font-bold text-gray-900">Editar lista</h1>
        </div>
        <ButtonGeneral
          data-tour="shopping-start"
          type="button"
          className="flex items-center justify-center gap-2"
          onClick={() => navigate(`/hogar/${hogar_id}/${list_id}/do`)}
        >
          <MdOutlineShoppingCartCheckout className="text-xl" />
          Hacer la compra
        </ButtonGeneral>
      </div>

      <form
        className="grid w-full gap-3 rounded-xl border border-gray-200 bg-white p-4 md:grid-cols-[1fr_320px]"
        onSubmit={handleSubmitList(onSubmitUpdateList)}
      >
        <div>
          <InputGeneral
            placeholder="Nombre de la lista"
            {...registerList("title", { required: true })}
          />
          {errorsList.title && (
            <p className="mt-1 text-xs text-red-500">
              El nombre de la lista es obligatorio
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <ButtonSecondary
            type="button"
            className="w-full px-3 text-red-500"
            children="Eliminar lista"
            onClick={() => setModalDeleteList(true)}
          />
          <ButtonGeneral
            type="submit"
            loading={mutationUpdateList.isPending}
            children="Guardar nombre"
            className="w-full px-3"
          />
        </div>
      </form>

      <div className="flex w-full flex-row items-center gap-2">
        <InputGeneral
          placeholder="Nombre del Pro..."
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
          className="h-12 shrink-0 rounded-lg border border-amber-200 bg-white px-4 text-sm font-bold text-amber-600 shadow-sm transition hover:bg-amber-50 hover:text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200"
        >
          Borrar
        </button>
      </div>

      {currentItems?.length === 0 && (
        <p className="text-center">Esta lista todavía no tiene productos.</p>
      )}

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

      <div
        className={`bottom-5 right-5 z-40 ${
          currentItemsCount > 3 ? "fixed" : "static"
        } ${currentItemsCount > 6 ? "md:fixed" : "md:static"} ${
          currentItemsCount > 9 ? "lg:fixed" : "lg:static"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <ButtonSecondary
            type="button"
            data-tour="list-import-text"
            className="rounded-full bg-white shadow-lg"
            onClick={() => setModalImportText(true)}
          >
            <span className="flex items-center justify-center gap-2">
              <MdContentPaste /> Pegar lista
            </span>
          </ButtonSecondary>
          <ButtonGeneral
            data-tour="list-add-product"
            className="flex items-center gap-2 bg-[color:var(--color-primary)] text-white px-4 py-2 rounded-full shadow-lg hover:bg-blue-600"
            onClick={() => {
              setModalCreateItem(true);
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
                <span>Añadir otro producto</span>
              </>
            }
          />
        </div>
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
