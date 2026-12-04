import { useEffect, useRef } from 'https://esm.sh/preact/hooks'

import html from '../html.js'

const Drawer = ({
  children,
  isOpen,
  drawerMode,
  setDrawerToDefault,
  closeDrawer,
  label = 'Drawer',
  isLoading = false,
  loadingContent = null,
}) => {
  const startY = useRef(0)
  const startHeight = useRef(0)
  const pointerId = useRef(null)
  const drawerRef = useRef(null)

  useEffect(() => {
    const drawer = drawerRef.current
    if (!drawer) return

    if (!isOpen) drawer.style.height = ''

  }, [isOpen])

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      closeDrawer()
      return
    }

    if (e.key !== 'Tab') return

    const focusableElements = [...e.currentTarget.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )]

    if (focusableElements.length === 0) {
      e.preventDefault()
      e.currentTarget.focus()
      return
    }
  }

  const onPointerDown = (e) => {
    startY.current = e.clientY
    startHeight.current = drawerRef.current.offsetHeight
    pointerId.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e) => {
    if (e.pointerId !== pointerId.current) return

    const newHeight = startHeight.current - (e.clientY - startY.current)
    drawerRef.current.style.height = `${newHeight}px`
  }

  const onPointerUp = (e) => {
    if (e.pointerId !== pointerId.current) return

    e.currentTarget.releasePointerCapture(e.pointerId)
    pointerId.current = null
    if (drawerRef.current.offsetHeight < 30) {
      closeDrawer()
      drawerRef.current.style.height = ''
    }
  }

  const onHandleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const minHeight = 0
      const newHeight = Math.max(drawerRef.current.offsetHeight - 40, minHeight)
      drawerRef.current.style.height = `${newHeight}px`
      return
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      const maxHeight = window.innerHeight * 0.875
      const newHeight = Math.min(drawerRef.current.offsetHeight + 40, maxHeight)
      drawerRef.current.style.height = `${newHeight}px`
      return
    }

    if (e.key === 'Escape') {
      e.preventDefault()
      closeDrawer()
      return
    }
  }

  const backdropClass = isOpen && (drawerMode === 'locations')
    ? 'bg-black opacity-80 z-1 pointer-events-auto'
    : 'opacity-0 z-0 pointer-events-none'

  if(!isOpen && (drawerMode === 'locations' || drawerMode === 'routes' || drawerMode === 'routes-public' || drawerMode === 'routes-history')) {
    setDrawerToDefault()
  }

  return html`
    <div id="drawer-wrapper">
      <div onClick=${closeDrawer} aria-hidden=${!isOpen} class="${backdropClass} fixed inset-0 transition-all bg-(--color-gray-700) xl:hidden"></div>
      <div
        id="drawer"
        ref=${drawerRef}
        role="dialog"
        aria-modal="false"
        aria-hidden=${!isOpen}
        inert=${!isOpen}
        aria-label=${label}
        tabIndex="-1"
        onKeyDown=${onKeyDown}
        class="${drawerMode === 'locations'|| drawerMode === 'routes' || drawerMode === 'routes-public' || drawerMode === 'routes-history' ? 'pt-8 pl-8 pr-8' : 'p-8'} ${isOpen ? 'translate-y-0 z-3' : 'translate-y-full z-0'} fixed bottom-0 left-1/2 w-full max-w-[768px] ${drawerMode === 'routes' || drawerMode === 'routes-public' || drawerMode === 'routes-history' ? 'min-h-[30px]' : '' } ${drawerMode === 'locations' ? 'h-6/8' : drawerMode === 'routes' || drawerMode === 'routes-public' || drawerMode === 'routes-history' ? 'h-3/8' : ''} overflow-auto max-h-7/8 transition-transform -translate-x-1/2 rounded-t-2xl bg-(--bg-surface) border-t border-l border-r border-(--border-default) xl:right-0 xl:bottom-0 xl:left-auto xl:w-1/5 xl:max-w-none ${drawerMode === 'locations' || drawerMode === 'routes' || drawerMode === 'routes-public' || drawerMode === 'routes-history' ? 'xl:h-6/8' : 'xl:h-auto'} xl:min-h-0 xl:max-h-6/8 xl:translate-y-0 xl:pt-4 xl:px-4 xl:rounded-none xl:border-l-0 xl:border-t-0 xl:bg-(--bg-canvas) ${isOpen ? 'xl:translate-x-0' : 'xl:translate-x-full'} overflow-y-hidden"
      >
        <button
          type="button"
          aria-label="Resize drawer. Use Arrow Up to expand or Arrow Down to close."
          class="${drawerMode === 'locations' || drawerMode === 'routes' || drawerMode === 'routes-public' || drawerMode === 'routes-history' ? 'block' : 'hidden'} absolute top-3 left-1/2 transform -translate-x-1/2 max-w-[100px] w-full h-[5px] bg-(--color-gray-700) rounded-full xl:hidden"
          onKeyDown=${onHandleKeyDown}
          onPointerDown=${onPointerDown}
          onPointerMove=${onPointerMove}
          onPointerUp=${onPointerUp}
          onPointerCancel=${onPointerUp}
        ></button>
        ${isLoading ? loadingContent : children}
      </div>
    </div>
  `
}

export default Drawer