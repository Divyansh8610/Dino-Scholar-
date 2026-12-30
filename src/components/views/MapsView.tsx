import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  RotateCcw,
  Search,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ASSETS } from '../../data/cbseCurriculum';
import { MAP_LOCATIONS } from '../../data/mapTopics';
import type { MapLocation, UserProfile } from '../../types';
import { Button } from '../ui/Button';

interface MapsViewProps {
  profile: UserProfile;
  onMapMistake: (loc: MapLocation, pickedName: string) => Promise<void>;
}

export const MapsView: React.FC<MapsViewProps> = ({ profile, onMapMistake }) => {
  const [mapId, setMapId] = useState<'india' | 'world'>('india');
  const [mode, setMode] = useState<'explore' | 'quiz'>('explore');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [zoom, setZoom] = useState(1);
  const [selectedLoc, setSelectedLoc] = useState<MapLocation | null>(null);

  const [quizIdx, setQuizIdx] = useState(0);
  const [quizResult, setQuizResult] = useState<{ correct: boolean; picked: string } | null>(null);

  const locations = useMemo(() => {
    return MAP_LOCATIONS.filter(
      (l) =>
        l.mapId === mapId &&
        l.academicYears.includes(profile.academicYear) &&
        (categoryFilter === 'All' || l.category === categoryFilter) &&
        (!search.trim() ||
          l.name.toLowerCase().includes(search.toLowerCase()) ||
          l.stateOrRegion.toLowerCase().includes(search.toLowerCase()))
    );
  }, [mapId, categoryFilter, search, profile.academicYear]);

  const categories = useMemo(() => {
    const base = MAP_LOCATIONS.filter((l) => l.mapId === mapId).map((l) => l.category);
    return ['All', ...Array.from(new Set(base))];
  }, [mapId]);

  const quizLocations = useMemo(
    () => MAP_LOCATIONS.filter((l) => l.mapId === mapId),
    [mapId]
  );
  const currentTarget = quizLocations[quizIdx % Math.max(quizLocations.length, 1)] || null;

  const handleMarkerClick = async (loc: MapLocation) => {
    setSelectedLoc(loc);
    if (mode === 'quiz' && currentTarget && !quizResult) {
      const correct = loc.id === currentTarget.id;
      setQuizResult({ correct, picked: loc.name });
      if (!correct) {
        await onMapMistake(currentTarget, loc.name);
      }
    }
  };

  const mapSrc = mapId === 'india' ? ASSETS.mapIndia : ASSETS.mapWorld;

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#737987] dark:text-slate-400 mb-1">
            CBSE Social Science · Session {profile.academicYear}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#171923] dark:text-white">
            Interactive Maps
          </h1>
        </div>

        <div className="flex items-center gap-2 p-1 rounded-lg bg-[#F7F8FC] dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A]">
          <button
            type="button"
            onClick={() => {
              setMapId('india');
              setCategoryFilter('All');
              setSelectedLoc(null);
              setQuizIdx(0);
              setQuizResult(null);
              setZoom(1);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              mapId === 'india'
                ? 'bg-white dark:bg-[#222736] text-[#171923] dark:text-white shadow-sm'
                : 'text-[#737987]'
            }`}
          >
            India Outline Map
          </button>
          <button
            type="button"
            onClick={() => {
              setMapId('world');
              setCategoryFilter('All');
              setSelectedLoc(null);
              setQuizIdx(0);
              setQuizResult(null);
              setZoom(1);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              mapId === 'world'
                ? 'bg-white dark:bg-[#222736] text-[#171923] dark:text-white shadow-sm'
                : 'text-[#737987]'
            }`}
          >
            World Map
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F7F8FC] dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A]">
            <button
              type="button"
              onClick={() => {
                setMode('explore');
                setQuizResult(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                mode === 'explore'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#737987]'
              }`}
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('quiz');
                setQuizResult(null);
                setSelectedLoc(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                mode === 'quiz' ? 'bg-[#4F46E5] text-white' : 'text-[#737987]'
              }`}
            >
              Board Map Quiz
            </button>
          </div>

          <select
            aria-label="Filter map layer"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#737987] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search location..."
              className="h-9 pl-8 pr-3 rounded-lg border border-[#E7E9EF] dark:border-[#2A3042] bg-white dark:bg-[#171A24] text-xs text-[#171923] dark:text-white"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            icon={<ZoomOut className="w-3.5 h-3.5" />}
          />
          <span className="text-xs tabular-nums text-[#737987] w-11 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            size="sm"
            variant="secondary"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
            icon={<ZoomIn className="w-3.5 h-3.5" />}
          />
          <Button
            size="sm"
            variant="secondary"
            aria-label="Reset zoom"
            onClick={() => setZoom(1)}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          />
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white overflow-auto p-3">
          <div
            className="relative mx-auto transition-transform duration-200 origin-top-left"
            style={{ width: `${zoom * 100}%`, maxWidth: 'none' }}
          >
            <img
              src={mapSrc}
              alt={mapId === 'india' ? 'India outline map' : 'World outline map'}
              referrerPolicy="no-referrer"
              className="w-full h-auto block select-none"
              draggable={false}
            />
            {locations.map((loc) => {
              const isSelected = selectedLoc?.id === loc.id;
              const isTargetReveal = quizResult && currentTarget?.id === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  title={mode === 'explore' ? loc.name : 'Select location'}
                  aria-label={mode === 'explore' ? loc.name : `Marker in ${loc.stateOrRegion}`}
                  onClick={() => void handleMarkerClick(loc)}
                  style={{ left: `${loc.xPercent}%`, top: `${loc.yPercent}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center border-2 border-white shadow-sm transition-transform cursor-pointer hover:scale-125 ${
                    isTargetReveal
                      ? 'bg-[#16865B] text-white scale-125'
                      : isSelected
                        ? 'bg-[#F28B82] text-white scale-110'
                        : 'bg-[#4F46E5] text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          {mode === 'quiz' && currentTarget ? (
            <div className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-4">
              <p className="text-xs font-medium text-[#4F46E5] dark:text-indigo-400">
                Question {(quizIdx % quizLocations.length) + 1} of {quizLocations.length} ·{' '}
                {currentTarget.category}
              </p>
              <h2 className="text-base font-semibold text-[#171923] dark:text-white leading-snug">
                {currentTarget.questionPrompt}
              </h2>
              <p className="text-xs text-[#737987] dark:text-slate-400">
                Click the matching pin marker on the map.
              </p>

              {quizResult && (
                <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#131620] space-y-2">
                  <div
                    className={`flex items-center gap-2 text-sm font-semibold ${
                      quizResult.correct ? 'text-[#16865B]' : 'text-[#D94848]'
                    }`}
                  >
                    {quizResult.correct ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    {quizResult.correct ? 'Correct location' : `You picked ${quizResult.picked}`}
                  </div>
                  <p className="text-xs text-[#171923] dark:text-slate-200">
                    <strong>{currentTarget.name}</strong> ({currentTarget.stateOrRegion}):{' '}
                    {currentTarget.description}
                  </p>
                  <Button
                    size="sm"
                    onClick={() => {
                      setQuizIdx((prev) => prev + 1);
                      setQuizResult(null);
                      setSelectedLoc(null);
                    }}
                  >
                    Next map question
                  </Button>
                </div>
              )}
            </div>
          ) : selectedLoc ? (
            <div className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24] space-y-2">
              <p className="text-xs text-[#4F46E5] dark:text-indigo-400 font-medium">
                {selectedLoc.category} · {selectedLoc.stateOrRegion}
              </p>
              <h2 className="text-lg font-semibold text-[#171923] dark:text-white">
                {selectedLoc.name}
              </h2>
              <p className="text-sm text-[#737987] dark:text-slate-300 leading-relaxed">
                {selectedLoc.description}
              </p>
            </div>
          ) : (
            <div className="p-6 rounded-2xl border border-[#E7E9EF] dark:border-[#262B3A] bg-white dark:bg-[#171A24]">
              <p className="text-sm text-[#737987] dark:text-slate-400">
                Select any pin on the map to view CBSE notes, or switch to <strong>Board Map Quiz</strong> to practise.
              </p>
            </div>
          )}

          <div className="border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl bg-white dark:bg-[#171A24] divide-y divide-[#E7E9EF] dark:divide-[#262B3A] max-h-72 overflow-y-auto">
            {locations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => mode === 'explore' && setSelectedLoc(loc)}
                className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#F7F8FC] dark:hover:bg-[#1E2230] cursor-pointer"
              >
                <span className="text-xs font-medium text-[#171923] dark:text-slate-100 truncate">
                  {mode === 'explore' ? loc.name : loc.category}
                </span>
                <span className="text-xs text-[#737987] dark:text-slate-400 shrink-0">
                  {loc.stateOrRegion}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
