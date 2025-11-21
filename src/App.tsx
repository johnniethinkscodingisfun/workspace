import React, { useState, useRef, useCallback, useMemo } from "react";
import { Camera, CheckCircle, XCircle, Download, Trash2 } from "lucide-react";

// Types for our Bingo Card
interface BingoCard {
  id: number;
  photoUrl: string | null;
  isMarked: boolean;
  label: string;
}

// Spanish-only labels
const itemLabels: string[] = [
  "Haya visitado 2+ países este año",
  "Sea un/a #Swiftie",
  ">2 años viviendo en Zaragoza",
  "Nacido/a en Zaragoza",
  "Sabe usar una máquina de Espresso",
  "<1 año viviendo en Zaragoza",
  "Buen/a pastelero/a",
  "Haga investigación científica",
  "De Brasil",
  "Cuyo idioma nativo no sea ING, ESP, PORT",
  "De Colombia",
  "De Argentina",
  "Tenga un negocio",
  "Entrene en Metropolitan",
  "Haya comprado una casa este año",
  "Tenga coche",
  "Juegue al pádel",
  "Tenga una pareja que se llama Fran",
  "De EEUU",
  "Haya ido a un concierto este año",
  "Hace Improv",
  "Trabaja en remoto",
  "Haya conocido a Johnnie por 1ª vez en el último mes",
  "Haya viajado desde lejos para estar aquí hoy (Utebo no cuenta 😉)",
];

// Helper function to shuffle an array (Fisher-Yates algorithm)
const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

// Function to generate a fresh, randomized Bingo card
const generateBingoCards = (): BingoCard[] => {
  // Shuffle the items first
  const shuffledItems = shuffleArray(itemLabels);

  return Array(25)
    .fill(null)
    .map((_, index) => {
      let label = "";

      if (index === 12) {
        label = "ESPACIO LIBRE"; // Spanish for Free Space
      } else {
        const itemIndex = index < 12 ? index : index - 1;
        label = shuffledItems[itemIndex];
      }

      return {
        id: index,
        photoUrl: null,
        isMarked: false,
        label: label,
      };
    });
};

// Helper to load html2canvas from CDN if not present
const loadHtml2Canvas = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).html2canvas) {
      resolve((window as any).html2canvas);
      return;
    }
    const script = document.createElement("script");
    script.src =
      "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
    script.onload = () => resolve((window as any).html2canvas);
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

const App: React.FC = () => {
  // Initialize state with a randomized board
  const [cards, setCards] = useState<BingoCard[]>(() => generateBingoCards());

  // Ref for the entire card container to be captured as an image
  const cardRef = useRef<HTMLDivElement>(null);

  // FIX: Use a simpler ref strategy (Callback Refs) to avoid TypeScript errors with createRef arrays
  const fileInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // --- Game Logic: Marking and Win Check ---

  // Checks for any Bingo lines
  const checkWin = useCallback((currentCards: BingoCard[]) => {
    const size = 5;
    const marked = currentCards.map((card) => card.isMarked);

    // Helper function to check a line (row, column, or diagonal)
    const isLineMarked = (indices: number[]) =>
      indices.every((index) => marked[index]);

    // 1. Check Rows
    for (let i = 0; i < size; i++) {
      const rowIndices = Array.from({ length: size }, (_, j) => i * size + j);
      if (isLineMarked(rowIndices)) return true;
    }

    // 2. Check Columns
    for (let j = 0; j < size; j++) {
      const colIndices = Array.from({ length: size }, (_, i) => i * size + j);
      if (isLineMarked(colIndices)) return true;
    }

    // 3. Check Diagonals
    const diag1 = Array.from({ length: size }, (_, i) => i * size + i);
    if (isLineMarked(diag1)) return true;

    const diag2 = Array.from(
      { length: size },
      (_, i) => i * size + (size - 1 - i)
    );
    if (isLineMarked(diag2)) return true;

    return false;
  }, []);

  // Function to handle toggling the marked status of a card
  const handleMarkToggle = useCallback(
    (cardIndex: number, isFromUpload = false) => {
      setCards((prevCards) => {
        const card = prevCards[cardIndex];

        // LOGIC: Block marking if it's not the Free Space AND it doesn't have a photo.
        if (!isFromUpload && card.id !== 12 && !card.photoUrl) {
          console.log("Cannot mark a box without an uploaded photo.");
          return prevCards;
        }

        // Toggle the marked status
        let updatedCards = prevCards.map((c, index) => {
          if (index === cardIndex) {
            // If from upload, we ensure it's marked (true). Otherwise, we toggle it.
            const isNewMarked = isFromUpload ? true : !c.isMarked;
            return { ...c, isMarked: isNewMarked };
          }
          return c;
        });

        if (checkWin(updatedCards)) {
          console.log("Bingo!");
        }

        return updatedCards;
      });
    },
    [checkWin]
  );

  // --- Core Logic: File Upload and Removal ---

  const handleFileChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>, cardIndex: number) => {
      const file = event.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
          // 1. Update card state with the new photo and mark it
          setCards((prevCards) =>
            prevCards.map((card, index) =>
              index === cardIndex
                ? { ...card, photoUrl: reader.result as string, isMarked: true }
                : card
            )
          );

          // 2. Trigger the win check
          setTimeout(() => handleMarkToggle(cardIndex, true), 0);
        };
        reader.readAsDataURL(file);

        // FIX: Reset the file input value to null so the onChange event fires again
        event.target.value = "";
      }
    },
    [handleMarkToggle]
  );

  const handleRemovePhoto = useCallback(
    (e: React.MouseEvent, cardIndex: number) => {
      e.stopPropagation(); // Prevent toggling the mark when clicking delete
      setCards((prevCards) =>
        prevCards.map((card, index) => {
          if (index === cardIndex) {
            // Clear photo and unmark
            return { ...card, photoUrl: null, isMarked: false };
          }
          return card;
        })
      );
    },
    []
  );

  const triggerFileInput = useCallback((cardIndex: number) => {
    const inputElement = fileInputRefs.current[cardIndex];
    if (inputElement) {
      inputElement.click();
    }
  }, []);

  // Resets the game with a NEW shuffled board
  const resetGame = () => {
    setCards(generateBingoCards());
  };

  // --- New Function: Download Image ---
  const downloadCardImage = useCallback(async () => {
    if (!cardRef.current) return;

    try {
      // Load html2canvas dynamically from CDN
      const html2canvas = await loadHtml2Canvas();

      if (!html2canvas) {
        alert("No se pudo cargar el componente de descarga.");
        return;
      }

      // Use html2canvas to capture the content of the cardRef element
      const canvas = await html2canvas(cardRef.current, {
        scale: 2, // Capture at a higher resolution
        allowTaint: true, // Allow external images (Data URLs are fine)
        useCORS: true,
      });

      // Convert canvas to data URL (PNG format)
      const image = canvas.toDataURL("image/png");

      // Create a temporary link element for download
      const a = document.createElement("a");
      a.href = image;
      a.download = "johnnies_thanksgiving_2025_bingo_card.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (error) {
      console.error("Error capturing the Bingo card:", error);
      alert("Hubo un error al guardar la imagen.");
    }
  }, []);

  // --- Header Rendering ---
  const renderHeaders = useMemo(() => {
    const bingoLetters = ["B", "I", "N", "G", "O"];
    return (
      <div className="grid grid-cols-5 w-full">
        {bingoLetters.map((letter) => (
          <div
            key={letter}
            // Responsive text size for header
            className="p-1 sm:p-2 text-center text-lg sm:text-2xl font-black bg-amber-800 text-white shadow-lg border-r border-amber-700 last:border-r-0"
          >
            {letter}
          </div>
        ))}
      </div>
    );
  }, []);

  return (
    // Reduced padding for mobile
    <div className="min-h-screen bg-orange-50 p-2 sm:p-8 flex flex-col items-center font-sans">
      <div className="flex flex-col items-center w-full">
        {/* Responsive Title */}
        <h1 className="text-2xl sm:text-4xl font-extrabold text-red-700 mb-2 mt-4 text-center">
          Johnnie's Thanksgiving 2025 Bingo
        </h1>
        {/* Responsive Description */}
        <p className="text-sm sm:text-base text-gray-700 mb-4 sm:mb-6 text-center max-w-lg font-medium">
          Tómate una foto con la persona que cumple la casilla.
          <br />
          <span className="text-base sm:text-lg font-bold text-orange-800 block mt-1">
            Encuentra a alguien que...
          </span>
        </p>

        {/* Responsive Buttons */}
        <div className="flex flex-wrap justify-center gap-2 sm:gap-4 mb-4 sm:mb-6">
          <button
            onClick={resetGame}
            className="px-4 py-1.5 sm:px-6 sm:py-2 text-sm sm:text-base bg-red-700 hover:bg-red-800 text-white font-semibold rounded-lg shadow-md transition duration-200 flex items-center"
          >
            Reset Card
          </button>
          <button
            onClick={downloadCardImage}
            className="px-4 py-1.5 sm:px-6 sm:py-2 text-sm sm:text-base bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg shadow-md transition duration-200 flex items-center space-x-2"
          >
            <Download className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>Save Card as Image</span>
          </button>
        </div>

        {/* Bingo Card Container */}
        <div
          ref={cardRef}
          className="w-full max-w-4xl border-2 sm:border-4 border-amber-800 rounded-xl overflow-hidden shadow-2xl bg-white"
        >
          {renderHeaders}
          <div className="grid grid-cols-5 aspect-square">
            {cards.map((card, index) => (
              <div
                key={card.id}
                className={`
                                    relative group overflow-hidden 
                                    border-t border-amber-300 
                                    ${
                                      index % 5 !== 4
                                        ? "border-r border-amber-300"
                                        : ""
                                    }
                                    transition-all duration-300 ease-in-out
                                `}
              >
                {/* Hidden file input */}
                <input
                  type="file"
                  accept="image/*"
                  ref={(el) => {
                    fileInputRefs.current[index] = el;
                  }}
                  onChange={(e) => handleFileChange(e, index)}
                  className="hidden"
                />

                {/* Card Content */}
                <div
                  className={`
                                        w-full h-full flex flex-col items-center justify-center text-center p-0.5 sm:p-1 
                                        cursor-pointer transform transition-transform duration-300
                                        ${
                                          card.isMarked
                                            ? "bg-yellow-100 hover:bg-yellow-200 border-2 sm:border-4 border-red-600"
                                            : "bg-white hover:bg-orange-50"
                                        }
                                    `}
                  // Handle click on the square (toggles marked status)
                  onClick={() => handleMarkToggle(index)}
                >
                  {/* Image Display */}
                  {card.photoUrl ? (
                    <div className="relative w-full h-full group">
                      <img
                        src={card.photoUrl}
                        alt={`Bingo Card Image ${index}`}
                        className="w-full h-full object-cover"
                      />

                      {/* Remove Photo Button */}
                      <button
                        onClick={(e) => handleRemovePhoto(e, index)}
                        className="absolute top-1 left-1 sm:top-2 sm:left-2 p-1 sm:p-1.5 bg-red-600 text-white rounded-full shadow-md hover:bg-red-700 transition opacity-80 hover:opacity-100 z-20"
                        title="Remove Photo"
                      >
                        <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                      </button>

                      {/* Checkmark */}
                      {card.isMarked && (
                        <div className="absolute top-1 right-1 sm:top-2 sm:right-2 bg-red-600 rounded-full p-0.5 sm:p-1 shadow-xl transform scale-110 z-10">
                          <CheckCircle className="w-3 h-3 sm:w-6 sm:h-6 text-white" />
                        </div>
                      )}

                      {/* Overlay Label */}
                      <div className="absolute inset-x-0 bottom-0 bg-black bg-opacity-40 text-white text-[8px] sm:text-xs font-medium p-0.5 sm:p-1 leading-none">
                        <div className="text-center">{card.label}</div>
                      </div>
                    </div>
                  ) : (
                    /* Placeholder */
                    <div className="flex flex-col items-center justify-center w-full h-full p-0.5 relative overflow-hidden">
                      {card.id === 12 ? (
                        card.isMarked ? (
                          <div className="flex flex-col items-center justify-center w-full h-full leading-none">
                            <XCircle className="w-1/3 h-1/3 text-red-700 mb-0.5" />
                            <span className="text-[10px] sm:text-lg font-medium text-red-700 text-center">
                              {card.label}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center w-full h-full px-0.5 leading-none">
                            <span className="text-[10px] sm:text-lg font-medium text-orange-600 text-center">
                              {card.label}
                            </span>
                          </div>
                        )
                      ) : (
                        // UPDATED MOBILE LAYOUT: Smaller text and tight spacing
                        <div className="flex flex-col justify-center items-center w-full h-full gap-0.5 sm:gap-1">
                          {/* Camera button */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerFileInput(index);
                            }}
                            className="p-1 sm:p-1.5 bg-orange-500 text-white rounded-full shadow-lg hover:bg-orange-600 transition z-10 flex-shrink-0"
                            title="Upload Photo"
                          >
                            <Camera className="w-3 h-3 sm:w-6 sm:h-6" />
                          </button>

                          {/* Spanish text */}
                          <span className="text-center text-[8px] sm:text-xs font-medium text-gray-700 w-full leading-none sm:leading-tight break-words px-0.5">
                            {card.label}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <footer className="mt-8 text-sm text-gray-500">
          <p>
            Note: Images are stored only while the app is running in your
            browser.
          </p>
        </footer>
      </div>{" "}
      {/* End of Content Wrapper */}
    </div>
  );
};

export default App;
