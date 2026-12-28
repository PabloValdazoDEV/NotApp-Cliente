import "./TourLook.css";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import toast from "react-hot-toast";
import { user } from "../../store/userAtom";
import {
  completeInstallPrompt,
  completeOnboarding,
  ensureTutorialHome,
  getOnboarding,
  skipOnboarding,
} from "../../api/onboarding";
import ButtonGeneral from "../Buttons/ButtonGeneral";
import ButtonSecondary from "../Buttons/ButtonSecondary";

// 4: tutorial adaptado al rediseño. Quien ya lo vio lo verá una vez más; no se borra nada (se reutiliza su hogar Tutorial).
const ONBOARDING_VERSION = 4;
const ONBOARDING_REPLAY_KEY = "notapp:onboarding:replay";
const CARD_WIDTH = 360;
const CARD_ESTIMATED_HEIGHT = 300;
const CARD_GAP = 16;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const getInstallInstructions = () => {
  const userAgent = navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent);
  const isAndroid = /android/.test(userAgent);

  if (isIOS) {
    return {
      title: "Añade NotApp a tu inicio en iPhone",
      items: [
        "Abre NotApp desde Safari, Chrome u otro navegador compatible.",
        "Pulsa el botón Compartir.",
        "Elige Añadir a pantalla de inicio.",
        "Confirma con Añadir.",
      ],
    };
  }

  if (isAndroid) {
    return {
      title: "Añade NotApp a tu inicio en Android",
      items: [
        "Abre NotApp desde Chrome.",
        "Pulsa el menú de tres puntos.",
        "Elige Añadir a pantalla de inicio o Instalar app.",
        "Confirma la instalación.",
      ],
    };
  }

  return {
    title: "Añade NotApp a tus accesos",
    items: [
      "En móvil puedes añadir NotApp a la pantalla de inicio.",
      "Busca la opción Instalar app o Añadir a pantalla de inicio en tu navegador.",
      "Puedes saltar este paso y seguir usando NotApp desde el navegador.",
    ],
  };
};

const buildSteps = ({ onboarding, tutorialHomeId, tutorialListId }) => {
  const installDone =
    onboarding?.installPromptCompletedAt || onboarding?.installPromptSkippedAt;
  const installInstructions = getInstallInstructions();

  return [
    {
      id: "welcome",
      title: "Bienvenido a NotApp",
      text: "Te enseño lo esencial para organizar hogares, preparar listas y practicar en un espacio de prueba.",
    },
    !installDone && {
      id: "install",
      title: installInstructions.title,
      text: "Si quieres usar NotApp como una app, crea un acceso directo en tu pantalla de inicio.",
      items: installInstructions.items,
    },
    {
      id: "home-create",
      route: "/home",
      target: "home-create",
      title: "Crea tus hogares",
      text: "Un hogar es el espacio compartido donde organizas miembros, productos y listas.",
    },
    {
      id: "home-card",
      route: "/home",
      target: "home-card",
      title: "Entra en un hogar",
      text: "Cada fila te lleva a un hogar. La estrella lo deja arriba y, si mantienes pulsado un hogar, puedes moverlo de sitio. Para practicar usaremos un hogar Tutorial separado del trabajo real.",
    },
    tutorialHomeId && {
      id: "tutorial-home",
      route: `/hogar/${tutorialHomeId}`,
      title: "Hogar Tutorial",
      text: "Este hogar es tu zona de pruebas. Puedes tocar opciones, crear productos y aprender el flujo sin afectar a tus hogares reales.",
    },
    tutorialHomeId && {
      id: "home-tabs",
      route: `/hogar/${tutorialHomeId}`,
      section: "lista",
      target: "hogar-tabs",
      title: "Secciones del hogar",
      text: "Aquí cambias entre listas, productos y menú. «Hogares» te lleva a todos tus hogares.",
    },
    tutorialHomeId && {
      id: "members",
      route: `/hogar/${tutorialHomeId}`,
      section: "lista",
      target: "hogar-manage",
      title: "Gestionar el hogar",
      text: "Desde el botón «…» ves los miembros, invitas a otras personas, cambias el nombre o la foto del hogar y puedes salir de él.",
    },
    tutorialHomeId && {
      id: "lists",
      route: `/hogar/${tutorialHomeId}`,
      section: "lista",
      target: "hogar-lists-tab",
      title: "Listas",
      text: "Las listas son lo que usarás para preparar una compra concreta.",
    },
    tutorialHomeId && {
      id: "menu-tab",
      route: `/hogar/${tutorialHomeId}`,
      target: "hogar-menu-tab",
      title: "Menú semanal",
      text: "Desde Menú planificas las comidas de cada día y guardas tus recetas. Al abrir una receta, «Empezar a cocinar» te lleva paso a paso.",
    },
    tutorialHomeId && {
      id: "menu-shopping",
      route: `/hogar/${tutorialHomeId}`,
      section: "menu",
      target: "menu-shopping",
      title: "Del menú a la compra",
      text: "Con este botón añades a una lista los ingredientes de las recetas de la semana, ya sumados.",
    },
    tutorialHomeId && {
      id: "list-create",
      route: `/hogar/${tutorialHomeId}`,
      section: "lista",
      target: "list-create",
      title: "Crea listas",
      text: "Con «＋» creas una nueva lista para una compra o una necesidad concreta.",
    },
    tutorialHomeId && {
      id: "list-card-actions",
      route: `/hogar/${tutorialHomeId}`,
      section: "lista",
      target: "list-card-actions",
      title: "Edita o empieza la compra",
      text: "En cada lista puedes editar productos y cantidades, o entrar en modo compra para registrar lo que encuentras.",
    },
    tutorialHomeId &&
      tutorialListId && {
        id: "list-add-screen",
        route: `/hogar/${tutorialHomeId}/${tutorialListId}/add`,
        target: "list-add-product",
        title: "Añade productos a una lista",
        text: "En Preparar lista añades productos del hogar eligiéndolos por su foto, varios a la vez, y ajustas las cantidades antes de salir.",
      },
    tutorialHomeId &&
      tutorialListId && {
        id: "list-edit-mode",
        route: `/hogar/${tutorialHomeId}/${tutorialListId}/add`,
        target: "list-edit",
        title: "Edita o quita productos",
        text: "Toca un producto para cambiar su nombre, foto o categoría. Con «Editar» puedes quitar varios a la vez, y también puedes deslizar una fila a la izquierda.",
      },
    tutorialHomeId &&
      tutorialListId && {
        id: "list-import-text",
        route: `/hogar/${tutorialHomeId}/${tutorialListId}/add`,
        target: "list-import-text",
      title: "Pega una lista o usa tu IA",
      text: "Copia tu catálogo para preparar la lista con tu IA. Al pegarla puedes ajustar cantidades, sumar productos y crear los que falten con foto.",
      },
    tutorialHomeId && {
      id: "products",
      route: `/hogar/${tutorialHomeId}`,
      section: "productos",
      target: "hogar-products-tab",
      title: "Productos",
      text: "En productos guardas los artículos habituales del hogar para reutilizarlos en listas.",
    },
    tutorialHomeId && {
      id: "product-create",
      route: `/hogar/${tutorialHomeId}`,
      section: "productos",
      target: "product-create",
      title: "Añade productos",
      text: "Puedes crear productos con nombre, descripción, supermercado, categorías e imagen.",
    },
    tutorialHomeId && {
      id: "product-import",
      route: `/hogar/${tutorialHomeId}`,
      section: "productos",
      target: "hogar-manage",
      title: "Importa productos o usa tu IA",
      text: "En «…» puedes traer básicos recomendados o productos de otro hogar, y copiar tu catálogo para preparar una lista con tu IA.",
    },
    tutorialHomeId && {
      id: "product-images",
      route: `/hogar/${tutorialHomeId}`,
      section: "productos",
      target: "product-create",
      title: "Fotos de producto",
      text: "Al crear o editar un producto puedes subir una imagen, tomar una foto con la cámara o buscar sugerencias en internet. Si la conexión es mala, NotApp te avisa.",
    },
    tutorialHomeId && {
      id: "shopping-mode",
      route: tutorialListId
        ? `/hogar/${tutorialHomeId}/${tutorialListId}/do`
        : `/hogar/${tutorialHomeId}`,
      section: tutorialListId ? undefined : "lista",
      target: tutorialListId ? "shopping-register-status" : "list-card-do",
      title: "Modo compra",
      text: "Toca la cesta cuando cojas un producto. Si no lo encuentras, desliza la fila a la izquierda. Al tocar la foto la ves en grande con los mismos botones.",
    },
    tutorialHomeId &&
      tutorialListId && {
        id: "shopping-view",
        route: `/hogar/${tutorialHomeId}/${tutorialListId}/do`,
        target: "shopping-view",
        title: "Lista o fotos",
        text: "Cambia a «Fotos» para ver los productos en grande y reconocerlos en la tienda. Si te quedas sin conexión, lo que marques se guarda y se envía al volver; verás un aviso arriba.",
      },
    {
      id: "profile",
      route: "/profile",
      target: "profile-link",
      title: "Perfil e invitaciones",
      text: "En tu perfil editas tus datos, ves tu plan, aceptas invitaciones y cierras sesión. Las invitaciones también aparecen arriba en Hogares.",
    },
    {
      id: "finish",
      title: "Ya tienes lo básico",
      text: "Puedes volver a ver este tutorial desde tu perfil. Reutilizaremos el mismo hogar Tutorial para que no se dupliquen espacios de prueba.",
    },
  ].filter(Boolean);
};

const getCardPosition = (targetRect) => {
  if (!targetRect) {
    return {
      left: "50%",
      top: "50%",
      width: "min(380px, calc(100vw - 32px))",
      transform: "translate(-50%, -50%)",
    };
  }

  const cardWidth = Math.min(CARD_WIDTH, window.innerWidth - 32);
  const belowSpace = window.innerHeight - targetRect.bottom;
  const aboveSpace = targetRect.top;
  const rightSpace = window.innerWidth - targetRect.right;
  const leftSpace = targetRect.left;
  const canGoRight = rightSpace >= cardWidth + CARD_GAP;
  const canGoLeft = leftSpace >= cardWidth + CARD_GAP;
  const canGoBelow = belowSpace >= CARD_ESTIMATED_HEIGHT + CARD_GAP;
  const canGoAbove = aboveSpace >= CARD_ESTIMATED_HEIGHT + CARD_GAP;

  if (canGoRight) {
    return {
      left: `${targetRect.right + CARD_GAP}px`,
      top: `${clamp(
        targetRect.top,
        16,
        window.innerHeight - CARD_ESTIMATED_HEIGHT - 16
      )}px`,
      width: `${cardWidth}px`,
    };
  }

  if (canGoLeft) {
    return {
      left: `${targetRect.left - cardWidth - CARD_GAP}px`,
      top: `${clamp(
        targetRect.top,
        16,
        window.innerHeight - CARD_ESTIMATED_HEIGHT - 16
      )}px`,
      width: `${cardWidth}px`,
    };
  }

  if (canGoBelow || belowSpace >= aboveSpace) {
    return {
      left: `${clamp(targetRect.left, 16, window.innerWidth - cardWidth - 16)}px`,
      top: `${Math.min(
        targetRect.bottom + CARD_GAP,
        window.innerHeight - CARD_ESTIMATED_HEIGHT - 16
      )}px`,
      width: `${cardWidth}px`,
    };
  }

  if (canGoAbove || aboveSpace > belowSpace) {
    return {
      left: `${clamp(targetRect.left, 16, window.innerWidth - cardWidth - 16)}px`,
      top: `${Math.max(16, targetRect.top - CARD_ESTIMATED_HEIGHT - CARD_GAP)}px`,
      width: `${cardWidth}px`,
    };
  }

  return {
    left: "50%",
    top: "50%",
    width: "min(380px, calc(100vw - 32px))",
    transform: "translate(-50%, -50%)",
  };
};

export default function OnboardingTour() {
  const userContext = useAtomValue(user);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [ensuredTutorialHomeId, setEnsuredTutorialHomeId] = useState("");
  const [ensuredTutorialListId, setEnsuredTutorialListId] = useState("");
  const [forceReplay, setForceReplay] = useState(
    () => localStorage.getItem(ONBOARDING_REPLAY_KEY) === "true"
  );

  const { data: onboardingResponse, isLoading } = useQuery({
    queryKey: ["onboarding", userContext?.id],
    queryFn: getOnboarding,
    enabled: Boolean(userContext?.id),
    staleTime: 1000 * 60 * 5,
  });

  const onboarding = onboardingResponse?.onboarding;
  const tutorialHomeId =
    forceReplay
      ? ensuredTutorialHomeId || onboarding?.tutorialHomeId || ""
      : onboarding?.tutorialHomeId || ensuredTutorialHomeId || "";
  const tutorialListId = onboarding?.tutorialListId || "";
  const resolvedTutorialListId = tutorialListId || ensuredTutorialListId;
  const shouldShow =
    onboardingResponse?.success !== false &&
    onboarding &&
    (onboarding.completed === false ||
      Number(onboarding.version || 0) < ONBOARDING_VERSION ||
      forceReplay);
  useEffect(() => {
    if (!shouldShow) return undefined;
    document.documentElement.dataset.tour = "on";
    return () => { delete document.documentElement.dataset.tour; };
  }, [shouldShow]);
  const steps = useMemo(
    () =>
      buildSteps({
        onboarding,
        tutorialHomeId,
        tutorialListId: resolvedTutorialListId,
      }),
    [onboarding, tutorialHomeId, resolvedTutorialListId]
  );
  const currentStep = steps[stepIndex];

  useEffect(() => {
    const replayOnboarding = () => {
      localStorage.setItem(ONBOARDING_REPLAY_KEY, "true");
      setEnsuredTutorialHomeId("");
      setEnsuredTutorialListId("");
      setStepIndex(0);
      setForceReplay(true);
    };

    window.addEventListener("notapp:onboarding:replay", replayOnboarding);

    return () => {
      window.removeEventListener("notapp:onboarding:replay", replayOnboarding);
    };
  }, []);

  const closeReplay = (message = "Tutorial cerrado") => {
    localStorage.removeItem(ONBOARDING_REPLAY_KEY);
    setForceReplay(false);
    setStepIndex(0);
    toast.success(message);
  };

  const mutationEnsureTutorialHome = useMutation({
    mutationFn: ensureTutorialHome,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      if (response?.homeId) {
        setEnsuredTutorialHomeId(response.homeId);
        setEnsuredTutorialListId(response.listId || "");
        queryClient.invalidateQueries({ queryKey: ["onboarding", userContext?.id] });
      }
    },
  });

  const mutationComplete = useMutation({
    mutationFn: completeOnboarding,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["onboarding", userContext?.id] });
      toast.success("Tutorial completado");
    },
  });

  const mutationSkip = useMutation({
    mutationFn: skipOnboarding,
    onSuccess: (response) => {
      if (response?.success === false) {
        toast.error(response.message);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["onboarding", userContext?.id] });
      toast.success("Tutorial saltado");
    },
  });

  const mutationCompleteInstall = useMutation({
    mutationFn: completeInstallPrompt,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding", userContext?.id] });
    },
  });

  useEffect(() => {
    if (!shouldShow || isLoading) return;
    if (mutationEnsureTutorialHome.isPending) return;

    if (forceReplay && !ensuredTutorialHomeId) {
      mutationEnsureTutorialHome.mutate();
      return;
    }

    if (tutorialHomeId) return;

    mutationEnsureTutorialHome.mutate();
  }, [
    ensuredTutorialHomeId,
    forceReplay,
    isLoading,
    mutationEnsureTutorialHome,
    shouldShow,
    tutorialHomeId,
  ]);

  useEffect(() => {
    if (!shouldShow || !currentStep?.route) return;
    if (location.pathname === currentStep.route) return;

    navigate(currentStep.route);
  }, [currentStep?.route, location.pathname, navigate, shouldShow]);

  useEffect(() => {
    if (!shouldShow || !currentStep?.section) return;

    const timeoutId = window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("notapp:tour:set-home-section", {
          detail: currentStep.section,
        })
      );
    }, 200);

    return () => window.clearTimeout(timeoutId);
  }, [currentStep?.section, currentStep?.route, shouldShow]);

  useEffect(() => {
    if (!shouldShow || !currentStep?.target) {
      setTargetRect(null);
      return undefined;
    }

    let retryTimeoutId;
    let retryCount = 0;

    const measureTarget = () => {
      const elements = Array.from(
        document.querySelectorAll(`[data-tour="${currentStep.target}"]`)
      );
      const visibleElement = elements.find((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });

      if (!visibleElement) {
        setTargetRect(null);
        if (retryCount < 12) {
          retryCount += 1;
          retryTimeoutId = window.setTimeout(measureTarget, 250);
        }
        return;
      }

      visibleElement.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: "smooth",
      });
      setTargetRect(visibleElement.getBoundingClientRect());
    };

    const timeoutId = window.setTimeout(measureTarget, 300);
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(retryTimeoutId);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [currentStep?.target, location.pathname, shouldShow]);

  useEffect(() => {
    if (stepIndex <= steps.length - 1) return;
    setStepIndex(Math.max(steps.length - 1, 0));
  }, [stepIndex, steps.length]);

  if (!shouldShow || isLoading || !currentStep) return null;

  const isLastStep = stepIndex === steps.length - 1;
  const isInstallStep = currentStep.id === "install";
  const cardStyle = getCardPosition(targetRect);

  const goNext = () => {
    if (isInstallStep && !onboarding?.installPromptCompletedAt) {
      mutationCompleteInstall.mutate();
    }

    if (isLastStep) {
      if (forceReplay) {
        closeReplay("Tutorial visto");
        return;
      }

      mutationComplete.mutate({ version: ONBOARDING_VERSION });
      return;
    }

    setStepIndex((prev) => prev + 1);
  };

  const goPrevious = () => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  };

  const skipAll = () => {
    if (forceReplay) {
      closeReplay();
      return;
    }

    mutationSkip.mutate({ version: ONBOARDING_VERSION });
  };

  return (
    <div className="notapp-tour-layer fixed inset-0 z-[90]">
      {!targetRect && (
        <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[1px]" />
      )}
      {targetRect ? (
        <div
          className="pointer-events-none fixed rounded-xl border-2 border-white shadow-[0_0_0_9999px_rgba(15,23,42,0.55)] ring-4 ring-(--color-primary)"
          style={{
            left: targetRect.left - 6,
            top: targetRect.top - 6,
            width: targetRect.width + 12,
            height: targetRect.height + 12,
          }}
        />
      ) : (
        null
      )}
      <div
        className="notapp-tour-card fixed rounded-2xl bg-white p-5 shadow-2xl"
        style={cardStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="rounded-full bg-(--color-primary)/10 px-3 py-1 text-xs font-bold text-(--color-primary)">
            Paso {stepIndex + 1} de {steps.length}
          </span>
          <button
            type="button"
            className="text-xs font-semibold text-gray-500 hover:text-gray-900"
            onClick={skipAll}
          >
            Saltar tutorial
          </button>
        </div>
        <h2 id="onboarding-title" className="text-xl font-bold text-gray-900">
          {currentStep.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          {currentStep.text}
        </p>
        {currentStep.items && (
          <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm text-gray-700">
            {currentStep.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        )}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <ButtonSecondary
            type="button"
            className="w-full px-3"
            disabled={stepIndex === 0}
            onClick={goPrevious}
          >
            Anterior
          </ButtonSecondary>
          <ButtonGeneral
            type="button"
            className="w-full px-3"
            onClick={goNext}
            loading={mutationComplete.isPending || mutationCompleteInstall.isPending}
          >
            {isLastStep ? "Finalizar" : "Siguiente"}
          </ButtonGeneral>
        </div>
      </div>
    </div>
  );
}
