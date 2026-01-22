import { useState } from "react";
import { Settings, Clock, Shuffle, RotateCcw, X, GripVertical } from "lucide-react";

const DraftSettings = ({ settings, onUpdateSettings, onClose, isCommissioner, players = [] }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  const [draggedIndex, setDraggedIndex] = useState(null);

  // Initialize manual draft order if not set
  if (localSettings.draftOrder === 'manual' && !localSettings.manualDraftOrder) {
    localSettings.manualDraftOrder = players.map(p => p.name || p).filter(Boolean);
  }

  const handleSave = () => {
    onUpdateSettings(localSettings);
    onClose();
  };

  const handleReset = () => {
    const defaultSettings = {
      timePerPick: 90,
      draftOrder: 'random',
      numRounds: 16,
      draftStarted: false
    };
    setLocalSettings(defaultSettings);
  };

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    if (draggedIndex === null) return;

    const newOrder = [...localSettings.manualDraftOrder];
    const draggedItem = newOrder[draggedIndex];
    
    // Remove the dragged item
    newOrder.splice(draggedIndex, 1);
    
    // Insert at the new position
    newOrder.splice(dropIndex, 0, draggedItem);
    
    setLocalSettings({
      ...localSettings,
      manualDraftOrder: newOrder
    });
    
    setDraggedIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const updateDraftOrder = (orderType) => {
    const newSettings = { ...localSettings, draftOrder: orderType };
    if (orderType === 'manual') {
      // Initialize manual order with current players
      newSettings.manualDraftOrder = players.map(p => p.name || p).filter(Boolean);
    }
    setLocalSettings(newSettings);
  };

  if (!isCommissioner) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full mx-4 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Settings className="w-6 h-6 text-blue-500" />
              <h2 className="text-2xl font-bold text-gray-900">Draft Settings</h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          <div className="space-y-4 text-gray-700">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Time per Pick
              </span>
              <span className="font-bold">{settings.timePerPick === 0 ? 'No limit' : `${settings.timePerPick}s`}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="flex items-center gap-2">
                <Shuffle className="w-4 h-4" />
                Draft Order
              </span>
              <span className="font-bold capitalize">{settings.draftOrder}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4" />
                Number of Rounds
              </span>
              <span className="font-bold">{settings.numRounds}</span>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Timeout Punishment
              </span>
              <span className="font-bold capitalize">
                {settings.timeoutPunishment === 'none' ? 'None' : 
                 settings.timeoutPunishment === 'autodraft' ? 'Autodraft' : 'Mock'}
              </span>
            </div>
          </div>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500 mb-4">
              Only the commissioner can modify these settings
            </p>
            <button
              onClick={onClose}
              className="w-full py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-3xl p-8 max-w-md w-full mx-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Settings className="w-6 h-6 text-blue-500" />
            <h2 className="text-2xl font-bold text-gray-900">Draft Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Time per Pick */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
              <Clock className="w-4 h-4" />
              Time per Pick
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[30, 60, 90, 120].map(time => (
                <button
                  key={time}
                  onClick={() => setLocalSettings({...localSettings, timePerPick: time})}
                  className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
                    localSettings.timePerPick === time
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
                >
                  {time}s
                </button>
              ))}
              <button
                onClick={() => setLocalSettings({...localSettings, timePerPick: 0})}
                className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
                  localSettings.timePerPick === 0
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                No limit
              </button>
            </div>
            <input
              type="range"
              min="15"
              max="300"
              step="15"
              value={localSettings.timePerPick === 0 ? 15 : localSettings.timePerPick}
              onChange={(e) => setLocalSettings({...localSettings, timePerPick: parseInt(e.target.value)})}
              className="w-full mt-3 accent-blue-500"
            />
            <div className="text-center text-sm text-gray-500 mt-1">
              {localSettings.timePerPick === 0 ? 'No time limit' : `${localSettings.timePerPick} seconds`}
            </div>
          </div>

          {/* Draft Order */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
              <Shuffle className="w-4 h-4" />
              Draft Order
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => updateDraftOrder('random')}
                className={`py-3 px-4 rounded-lg text-sm font-medium transition-colors ${
                  localSettings.draftOrder === 'random'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                Random
              </button>
              <button
                onClick={() => updateDraftOrder('manual')}
                className={`py-3 px-4 rounded-lg text-sm font-medium transition-colors ${
                  localSettings.draftOrder === 'manual'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                Manual
              </button>
            </div>

            {/* Manual Draft Order Interface */}
            {localSettings.draftOrder === 'manual' && localSettings.manualDraftOrder && (
              <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">
                  Arrange Draft Order (drag to reorder):
                </h4>
                <div className="space-y-2">
                  {localSettings.manualDraftOrder.map((playerName, index) => (
                    <div
                      key={playerName}
                      draggable
                      onDragStart={(e) => handleDragStart(e, index)}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, index)}
                      onDragEnd={handleDragEnd}
                      className={`flex items-center gap-3 p-3 bg-white rounded-lg shadow-sm border-2 cursor-move transition-all ${
                        draggedIndex === index 
                          ? 'border-blue-500 bg-blue-50 opacity-50' 
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <GripVertical className="w-4 h-4 text-gray-400" />
                      <div className="flex-1 flex items-center justify-between">
                        <span className="font-medium text-gray-800">{playerName}</span>
                        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                          Pick #{index + 1}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  This is the order teams will draft in Round 1. Snake draft will alternate directions in subsequent rounds.
                </p>
              </div>
            )}
          </div>

          {/* Number of Rounds */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
              <RotateCcw className="w-4 h-4" />
              Number of Rounds
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[4, 8, 12, 16].map(rounds => (
                <button
                  key={rounds}
                  onClick={() => setLocalSettings({...localSettings, numRounds: rounds})}
                  className={`py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
                    localSettings.numRounds === rounds
                      ? 'bg-purple-500 text-white'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
                >
                  {rounds}
                </button>
              ))}
            </div>
            <input
              type="range"
              min="4"
              max="24"
              step="1"
              value={localSettings.numRounds}
              onChange={(e) => setLocalSettings({...localSettings, numRounds: parseInt(e.target.value)})}
              className="w-full mt-3 accent-purple-500"
            />
            <div className="text-center text-sm text-gray-500 mt-1">
              {localSettings.numRounds} rounds
            </div>
          </div>

          {/* Timeout Punishment */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 mb-3">
              <Clock className="w-4 h-4" />
              Timeout Punishment
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setLocalSettings({...localSettings, timeoutPunishment: 'none'})}
                className={`py-3 px-4 rounded-lg text-sm font-medium transition-colors ${
                  localSettings.timeoutPunishment === 'none'
                    ? 'bg-gray-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                None
              </button>
              <button
                onClick={() => setLocalSettings({...localSettings, timeoutPunishment: 'autodraft'})}
                className={`py-3 px-4 rounded-lg text-sm font-medium transition-colors ${
                  localSettings.timeoutPunishment === 'autodraft'
                    ? 'bg-red-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                Autodraft
              </button>
              <button
                onClick={() => setLocalSettings({...localSettings, timeoutPunishment: 'mock'})}
                className={`py-3 px-4 rounded-lg text-sm font-medium transition-colors ${
                  localSettings.timeoutPunishment === 'mock'
                    ? 'bg-yellow-500 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                Mock
              </button>
            </div>
            <div className="mt-2 text-xs text-gray-600">
              <p><strong>None:</strong> Timer resets without penalty</p>
              <p><strong>Autodraft:</strong> Bad sound & auto-pick</p>
              <p><strong>Mock:</strong> Bad sound every 10s until pick</p>
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-8">
          <button
            onClick={handleReset}
            className="flex-1 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={handleSave}
            className="flex-1 py-3 bg-blue-500 hover:bg-blue-600 text-white font-semibold rounded-xl transition-colors"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};

export default DraftSettings; 