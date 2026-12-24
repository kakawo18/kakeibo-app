'use client';

/**
 * アプリで使うアイコンの一覧
 *
 * 画面はここからだけ import する（ESLint で検査している）。アイコンの図柄や部品集を替えるときに、
 * このファイルだけで済むようにするため。太さは weight（regular / bold / fill）で変える。
 */
export {
  CalendarBlankIcon as IconCalendar,
  CaretDownIcon as IconChevronDown,
  CaretLeftIcon as IconChevronLeft,
  CaretRightIcon as IconChevronRight,
  CaretUpIcon as IconChevronUp,
  ChartBarIcon as IconChartBar,
  CloudArrowUpIcon as IconCloudUpload,
  CloudSlashIcon as IconCloudOff,
  DotsThreeVerticalIcon as IconDotsVertical,
  FunnelIcon as IconFilter,
  HouseIcon as IconHome,
  ListBulletsIcon as IconList,
  MagnifyingGlassIcon as IconSearch,
  PlusIcon as IconPlus,
  QuestionIcon as IconHelp,
  SlidersHorizontalIcon as IconAdjustmentsHorizontal,
  TrashIcon as IconTrash,
  XIcon as IconX,
} from '@phosphor-icons/react';
export type { Icon } from '@phosphor-icons/react';
