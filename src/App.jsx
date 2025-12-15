import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Mic,
  Search,
  Plus,
  MapPin,
  Box,
  Trash2,
  X,
  Save,
  Volume2,
  History,
  ArrowRight,
  Edit3,
  Clock,
  Hash,
  StickyNote,
  FileText,
  Sparkles,
  ClipboardList,
  MinusCircle,
  PlusCircle,
  Camera,
  Image as ImageIcon,
  Activity,
  Database,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';

// --- 這裡開始是我們辛苦寫好的 APP ---
const App = () => {
  // 1. 狀態管理
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem('findit-items');
      let parsedItems = saved ? JSON.parse(saved) : [];
      return parsedItems.map((item) => ({
        ...item,
        quantity: item.quantity || '',
        note: item.note || '',
        images: item.images || { name: null, location: null, note: null },
        history: (
          item.history || [{ location: item.location, date: item.date }]
        ).map((h) => ({
          ...h,
          quantity:
            h.quantity !== undefined
              ? h.quantity
              : h.location === item.location
              ? item.quantity
              : '',
        })),
      }));
    } catch (e) {
      return [];
    }
  });

  const [searchHistory, setSearchHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('findit-search-history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [view, setView] = useState('add');
  const [newItemName, setNewItemName] = useState('');
  const [newItemLocation, setNewItemLocation] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState('');
  const [newItemNote, setNewItemNote] = useState('');
  const [newItemImages, setNewItemImages] = useState({
    name: null,
    location: null,
    note: null,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [editingItemId, setEditingItemId] = useState(null);
  const [editLocation, setEditLocation] = useState('');
  const [editQuantity, setEditQuantity] = useState('');
  const [editNote, setEditNote] = useState('');
  const recognitionRef = useRef(null);

  // 2. 輔助功能
  useEffect(() => {
    try {
      localStorage.setItem('findit-items', JSON.stringify(items));
    } catch (e) {
      if (e.name === 'QuotaExceededError')
        showFeedback('⚠️ 手機空間滿了！建議刪除一些舊圖片。');
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'findit-search-history',
        JSON.stringify(searchHistory)
      );
    } catch (e) {}
  }, [searchHistory]);

  const showFeedback = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 3000);
  };

  const getCurrentTimestamp = () =>
    new Date().toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleImageUpload = (e, field, setter) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 400;
        const scaleSize = MAX_WIDTH / img.width;
        canvas.width = MAX_WIDTH;
        canvas.height = img.height * scaleSize;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        setter((prev) => ({ ...prev, [field]: dataUrl }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleVoiceInput = (targetField, setFunc) => {
    if (
      !('webkitSpeechRecognition' in window) &&
      !('SpeechRecognition' in window)
    ) {
      alert('您的瀏覽器不支援語音識別，請使用 Safari 或 Chrome。');
      return;
    }
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-TW';
    recognition.continuous = false;
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      setFunc(event.results[0][0].transcript);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
  };

  const updateSearchHistory = (query) => {
    if (!query.trim()) return;
    setSearchHistory((prev) =>
      [query, ...prev.filter((h) => h !== query)].slice(0, 10)
    );
  };

  const handleSearchSubmit = () => updateSearchHistory(searchQuery);

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const query = searchQuery.toLowerCase().trim();
    return items
      .map((item) => {
        let score = 0;
        const name = item.name.toLowerCase();
        const loc = item.location.toLowerCase();
        if (name === query) score += 100;
        else if (name.includes(query)) score += 60;
        if (loc.includes(query)) score += 40;
        return { ...item, matchScore: score };
      })
      .filter((item) => item.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [items, searchQuery]);

  const globalLogs = useMemo(() => {
    let logs = [];
    items.forEach((item) => {
      item.history.forEach((h) =>
        logs.push({ itemId: item.id, itemName: item.name, ...h })
      );
    });
    return logs.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [items]);

  const warehouseTree = useMemo(() => {
    const locations = {};
    const itemNames = new Set(items.map((i) => i.name.trim()));
    items.forEach((item) => {
      const loc = item.location.trim();
      if (!locations[loc]) locations[loc] = [];
      locations[loc].push(item);
    });
    const roots = Object.keys(locations).filter((loc) => !itemNames.has(loc));
    return { locations, roots };
  }, [items]);

  // 3. 動作處理
  const handleAddItem = (e) => {
    e.preventDefault();
    if (
      (!newItemName.trim() && !newItemImages.name) ||
      (!newItemLocation.trim() && !newItemImages.location)
    ) {
      showFeedback('請至少填寫或拍攝「物品」與「位置」！');
      return;
    }
    const finalName =
      newItemName.trim() || (newItemImages.name ? '📷 圖片物品' : '未命名');
    const finalLocation =
      newItemLocation.trim() ||
      (newItemImages.location ? '📷 圖片位置' : '未分類');
    const newItem = {
      id: Date.now(),
      name: finalName,
      location: finalLocation,
      quantity: newItemQuantity,
      note: newItemNote,
      images: newItemImages,
      date: getCurrentTimestamp(),
      history: [
        {
          location: finalLocation,
          quantity: newItemQuantity,
          date: getCurrentTimestamp(),
        },
      ],
    };
    setItems([newItem, ...items]);
    setNewItemName('');
    setNewItemLocation('');
    setNewItemQuantity('');
    setNewItemNote('');
    setNewItemImages({ name: null, location: null, note: null });
    showFeedback('🎉 記錄成功！');
  };

  const handleUpdateItem = (e) => {
    e.preventDefault();
    const updatedItems = items.map((item) => {
      if (item.id === editingItemId) {
        let newHistory = item.history;
        if (item.location !== editLocation || item.quantity !== editQuantity) {
          newHistory = [
            {
              location: editLocation,
              quantity: editQuantity,
              date: getCurrentTimestamp(),
            },
            ...item.history,
          ];
        }
        return {
          ...item,
          location: editLocation,
          quantity: editQuantity,
          note: editNote,
          date: getCurrentTimestamp(),
          history: newHistory,
        };
      }
      return item;
    });
    setItems(updatedItems);
    setEditingItemId(null);
    showFeedback('✅ 更新成功！');
  };

  const handleDeleteItem = (id) => {
    if (window.confirm('確定要刪除這筆紀錄嗎？'))
      setItems(items.filter((i) => i.id !== id));
  };

  // 4. 元件區
  const ImageInput = ({ label, field, value, onChange }) => (
    <div className="relative">
      <label className="text-xs font-bold text-slate-500 mb-1 flex items-center gap-1">
        {label}{' '}
        {value && <span className="text-teal-600 text-[10px]">(已拍)</span>}
      </label>
      <div className="flex gap-2">
        <input
          type="file"
          accept="image/*"
          capture="environment"
          id={`img-${field}`}
          className="hidden"
          onChange={(e) => handleImageUpload(e, field, onChange)}
        />
        <label
          htmlFor={`img-${field}`}
          className={`flex items-center justify-center p-2 rounded-lg cursor-pointer transition-colors border-2 ${
            value
              ? 'border-teal-500 bg-teal-50 text-teal-600'
              : 'border-slate-200 text-slate-400 hover:bg-slate-50'
          }`}
        >
          {value ? <ImageIcon size={20} /> : <Camera size={20} />}
        </label>
      </div>
      {value && (
        <div className="absolute top-8 left-12 z-10 w-16 h-16 rounded overflow-hidden border-2 border-white shadow-lg pointer-events-none">
          <img
            src={value}
            alt="preview"
            className="w-full h-full object-cover"
          />
        </div>
      )}
    </div>
  );

  const WarehouseNode = ({ locationName, tree, level = 0 }) => {
    const [expanded, setExpanded] = useState(true);
    const itemsInLoc = tree.locations[locationName] || [];
    if (itemsInLoc.length === 0) return null;
    return (
      <div className={`ml-${level > 0 ? 4 : 0} mt-2`}>
        <div
          onClick={() => setExpanded(!expanded)}
          className={`flex items-center gap-2 p-3 rounded-lg cursor-pointer transition-colors border ${
            level === 0
              ? 'bg-white border-slate-200 shadow-sm'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          {expanded ? (
            <ChevronDown size={16} className="text-slate-400" />
          ) : (
            <ChevronRight size={16} className="text-slate-400" />
          )}
          <Box
            size={16}
            className={level === 0 ? 'text-teal-600' : 'text-slate-500'}
          />
          <span className="font-bold text-slate-700">{locationName}</span>
          <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
            {itemsInLoc.length} 項物品
          </span>
        </div>
        {expanded && (
          <div className="pl-4 border-l-2 border-slate-100 ml-3">
            {itemsInLoc.map((item) => (
              <div key={item.id} className="py-2">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400"></span>
                  <span>{item.name}</span>
                  {item.quantity && (
                    <span className="text-[10px] bg-amber-100 text-amber-700 px-1 rounded">
                      x{item.quantity}
                    </span>
                  )}
                </div>
                {tree.locations[item.name] && (
                  <WarehouseNode
                    locationName={item.name}
                    tree={tree}
                    level={level + 1}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // 5. 主畫面渲染
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-28">
      <div className="bg-teal-600 text-white p-4 shadow-lg sticky top-0 z-30">
        <div className="max-w-md mx-auto flex justify-between items-center">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Box size={24} /> 收哪去了？
          </h1>
          <div className="text-xs opacity-80 bg-teal-700 px-2 py-1 rounded-full">
            {items.length} 物品
          </div>
        </div>
      </div>

      <main className="max-w-md mx-auto p-4 pt-4">
        {feedbackMsg && (
          <div className="fixed top-20 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white px-6 py-3 rounded-full shadow-2xl z-50 animate-bounce text-center w-max max-w-[90vw]">
            {feedbackMsg}
          </div>
        )}

        {view === 'add' && (
          <div className="animate-fade-in space-y-4">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <h2 className="text-lg font-bold text-slate-700 mb-4 flex items-center gap-2">
                <Plus className="text-teal-500" /> 新增紀錄
              </h2>
              <form onSubmit={handleAddItem} className="space-y-4">
                <div>
                  <label className="text-sm font-bold text-slate-500 mb-1 block">
                    物品名稱 / 照片
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        placeholder="輸入或拍照..."
                        className="w-full p-3 rounded-xl border-2 border-slate-200 focus:border-teal-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleVoiceInput('name', setNewItemName)}
                        className="absolute right-2 top-2 p-1 text-slate-400"
                      >
                        {isListening ? (
                          <Volume2
                            size={20}
                            className="text-red-500 animate-pulse"
                          />
                        ) : (
                          <Mic size={20} />
                        )}
                      </button>
                    </div>
                    <ImageInput
                      field="name"
                      value={newItemImages.name}
                      onChange={setNewItemImages}
                      label=""
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-500 mb-1 block">
                    收納位置 / 照片
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={newItemLocation}
                        onChange={(e) => setNewItemLocation(e.target.value)}
                        placeholder="輸入或拍照..."
                        className="w-full p-3 rounded-xl border-2 border-slate-200 focus:border-teal-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleVoiceInput('loc', setNewItemLocation)
                        }
                        className="absolute right-2 top-2 p-1 text-slate-400"
                      >
                        {isListening ? (
                          <Volume2
                            size={20}
                            className="text-red-500 animate-pulse"
                          />
                        ) : (
                          <Mic size={20} />
                        )}
                      </button>
                    </div>
                    <ImageInput
                      field="location"
                      value={newItemImages.location}
                      onChange={setNewItemImages}
                      label=""
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="w-1/3">
                    <label className="text-xs font-bold text-slate-500 mb-1 block">
                      數量
                    </label>
                    <input
                      type="text"
                      value={newItemQuantity}
                      onChange={(e) => setNewItemQuantity(e.target.value)}
                      placeholder="10個"
                      className="w-full p-2 border-2 border-slate-200 rounded-lg focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <label className="text-xs font-bold text-slate-500 mb-1 block">
                        備註
                      </label>
                      <ImageInput
                        field="note"
                        value={newItemImages.note}
                        onChange={setNewItemImages}
                        label=""
                      />
                    </div>
                    <input
                      type="text"
                      value={newItemNote}
                      onChange={(e) => setNewItemNote(e.target.value)}
                      placeholder="備註細節..."
                      className="w-full p-2 border-2 border-slate-200 rounded-lg focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full bg-teal-600 text-white py-3 rounded-xl font-bold shadow-md hover:bg-teal-700 active:scale-95 transition-transform flex justify-center items-center gap-2"
                >
                  <Save size={20} /> 保存紀錄
                </button>
              </form>
            </div>
          </div>
        )}

        {view === 'search' && (
          <div className="animate-fade-in space-y-4">
            <div className="sticky top-0 z-20 space-y-2">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onBlur={handleSearchSubmit}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearchSubmit()}
                  placeholder="搜尋物品、位置、備註..."
                  className="w-full p-3 pl-10 rounded-xl border-2 border-slate-200 shadow-md focus:border-teal-500 focus:outline-none bg-white"
                />
                <Search
                  className="absolute left-3 top-3.5 text-slate-400"
                  size={20}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-3.5 text-slate-400"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
              {searchHistory.length > 0 && !searchQuery && (
                <div className="flex flex-wrap gap-2 px-1">
                  {searchHistory.map((h, i) => (
                    <button
                      key={i}
                      onClick={() => setSearchQuery(h)}
                      className="px-3 py-1 bg-white border border-slate-200 rounded-full text-xs text-slate-500 hover:bg-teal-50 hover:text-teal-600 transition-colors"
                    >
                      {h}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setSearchHistory([]);
                      localStorage.removeItem('findit-search-history');
                    }}
                    className="px-2 py-1 text-xs text-slate-300 hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-4 pb-20">
              {filteredItems.map((item) => {
                const isEditing = editingItemId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`bg-white rounded-xl p-4 shadow-sm border ${
                      isEditing
                        ? 'border-teal-500 ring-1 ring-teal-500'
                        : 'border-slate-100'
                    }`}
                  >
                    {!isEditing && (
                      <>
                        <div className="flex justify-between items-start">
                          <div className="flex gap-3">
                            {item.images.name ? (
                              <img
                                src={item.images.name}
                                className="w-16 h-16 rounded object-cover border border-slate-100 bg-slate-50"
                                alt={item.name}
                              />
                            ) : (
                              <div className="w-16 h-16 rounded bg-slate-50 flex items-center justify-center text-slate-300">
                                <Box size={24} />
                              </div>
                            )}
                            <div>
                              <h3 className="font-bold text-lg text-slate-800">
                                {item.name}
                              </h3>
                              <div className="text-teal-600 font-medium flex items-center gap-1 mt-1">
                                <MapPin size={16} /> {item.location}
                              </div>
                              {item.quantity && (
                                <span className="text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-500 mt-1 inline-block">
                                  數量: {item.quantity}
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              setEditingItemId(item.id);
                              setEditLocation(item.location);
                              setEditQuantity(item.quantity);
                              setEditNote(item.note);
                            }}
                            className="p-2 text-slate-400 hover:text-teal-600 rounded-full hover:bg-teal-50 transition-colors"
                          >
                            <Edit3 size={18} />
                          </button>
                        </div>
                        {(item.images.location || item.images.note) && (
                          <div className="flex gap-2 mt-3 pl-[4.5rem]">
                            {item.images.location && (
                              <img
                                src={item.images.location}
                                className="w-10 h-10 rounded object-cover border border-slate-100"
                                title="位置照片"
                              />
                            )}
                            {item.images.note && (
                              <img
                                src={item.images.note}
                                className="w-10 h-10 rounded object-cover border border-slate-100"
                                title="備註照片"
                              />
                            )}
                          </div>
                        )}
                        <div className="mt-2 text-xs text-slate-400 flex justify-between items-center">
                          <span>{item.date}</span>
                          <span className="text-slate-300">{item.note}</span>
                        </div>
                      </>
                    )}
                    {isEditing && (
                      <form onSubmit={handleUpdateItem} className="space-y-3">
                        <div className="flex justify-between items-center mb-2">
                          <h3 className="font-bold text-teal-700">
                            🚚 變更位置 / 狀態
                          </h3>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="text-xs text-red-400 underline"
                          >
                            刪除物品
                          </button>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-500">
                            新位置
                          </label>
                          <div className="flex gap-1">
                            <input
                              type="text"
                              value={editLocation}
                              onChange={(e) => setEditLocation(e.target.value)}
                              className="flex-1 p-2 border rounded focus:border-teal-500 focus:outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleVoiceInput('editLoc', setEditLocation)
                              }
                              className="p-2 text-slate-400"
                            >
                              <Mic size={18} />
                            </button>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <div className="w-1/3">
                            <label className="text-xs font-bold text-slate-500">
                              數量
                            </label>
                            <input
                              type="text"
                              value={editQuantity}
                              onChange={(e) => setEditQuantity(e.target.value)}
                              className="w-full p-2 border rounded"
                            />
                          </div>
                          <div className="flex-1">
                            <label className="text-xs font-bold text-slate-500">
                              備註
                            </label>
                            <input
                              type="text"
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              className="w-full p-2 border rounded"
                            />
                          </div>
                        </div>
                        <div className="flex gap-2 pt-2">
                          <button
                            type="submit"
                            className="flex-1 bg-teal-600 text-white py-2 rounded font-bold"
                          >
                            確認變更
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="px-4 py-2 border rounded hover:bg-slate-50"
                          >
                            取消
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
              {filteredItems.length === 0 && (
                <div className="text-center text-slate-400 py-10">
                  找不到東西...
                </div>
              )}
            </div>
          </div>
        )}

        {view === 'log' && (
          <div className="animate-fade-in">
            <div className="bg-indigo-50 p-4 rounded-xl mb-4 border border-indigo-100 flex items-center gap-3">
              <Activity className="text-indigo-600" size={24} />
              <div>
                <h3 className="font-bold text-indigo-800">收納活動紀錄</h3>
                <p className="text-xs text-indigo-600">
                  追蹤所有物品的變動歷程
                </p>
              </div>
            </div>
            <div className="space-y-6 relative before:absolute before:left-[19px] before:top-4 before:bottom-0 before:w-[2px] before:bg-slate-200">
              {globalLogs.map((log, idx) => (
                <div key={idx} className="relative pl-10">
                  <div className="absolute left-[13px] top-1.5 w-3.5 h-3.5 bg-white border-2 border-indigo-400 rounded-full z-10"></div>
                  <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-100">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-slate-700">
                        {log.itemName}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {log.date}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-sm text-teal-600 mt-1">
                      <ArrowRight size={14} />
                      <span className="font-medium">{log.location}</span>
                      {log.quantity && (
                        <span className="text-xs text-slate-400 bg-slate-100 px-1 rounded ml-2">
                          x{log.quantity}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setSearchQuery(log.itemName);
                        setView('search');
                      }}
                      className="text-[10px] text-indigo-500 mt-2 underline"
                    >
                      查看此物品現況
                    </button>
                  </div>
                </div>
              ))}
              {globalLogs.length === 0 && (
                <div className="pl-10 text-slate-400">尚無活動紀錄</div>
              )}
            </div>
          </div>
        )}

        {view === 'warehouse' && (
          <div className="animate-fade-in pb-20">
            <div className="bg-amber-50 p-4 rounded-xl mb-4 border border-amber-100 flex items-center gap-3">
              <Database className="text-amber-600" size={24} />
              <div>
                <h3 className="font-bold text-amber-800">倉庫透視圖</h3>
                <p className="text-xs text-amber-600">一覽所有收納層級結構</p>
              </div>
            </div>
            <div className="space-y-2">
              {warehouseTree.roots.length === 0 ? (
                <div className="text-center text-slate-400 py-10">
                  還沒有建立收納層級喔！
                </div>
              ) : (
                warehouseTree.roots.map((rootName) => (
                  <WarehouseNode
                    key={rootName}
                    locationName={rootName}
                    tree={warehouseTree}
                    level={0}
                  />
                ))
              )}
            </div>
            <div className="mt-8 p-4 bg-slate-100 rounded-xl text-center">
              <p className="text-xs text-slate-500">
                💡 提示：這裡顯示的是「A 收在 B 裡面」的層級關係。
                <br />
                如果只有單層收納，會直接顯示在頂層。
              </p>
            </div>
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 pb-safe z-40 shadow-[0_-5px_15px_rgba(0,0,0,0.05)]">
        <div className="flex justify-around items-end">
          {[
            { id: 'add', icon: Plus, label: '記錄' },
            { id: 'search', icon: Search, label: '找東西' },
            { id: 'log', icon: Activity, label: '紀錄簿' },
            { id: 'warehouse', icon: Database, label: '倉庫' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setView(tab.id)}
              className={`flex-1 py-3 flex flex-col items-center gap-1 transition-all ${
                view === tab.id ? 'text-teal-600 scale-105' : 'text-slate-400'
              }`}
            >
              <tab.icon size={24} strokeWidth={view === tab.id ? 2.5 : 2} />
              <span className="text-[10px] font-bold">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
      <style>{`.pb-safe { padding-bottom: max(env(safe-area-inset-bottom), 20px); } @keyframes fade-in { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } } .animate-fade-in { animation: fade-in 0.3s ease-out forwards; }`}</style>
    </div>
  );
};

export default App;

