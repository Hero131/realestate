import { useEffect, useRef, useState } from 'react'
import {
  deletePropertyImage,
  fetchPropertyImages,
  uploadPropertyImage,
} from '@/lib/propertyImages'
import { setPropertyCoverImage } from '@/lib/adminProperties'
import type { PropertyImage } from '@/types/database'
import { CameraIcon } from '@/components/admin/AdminIcons'
import { CloseIcon } from '@/components/customer/PropertyIcons'
import { Card, ConfirmDialog } from '@/components/ui'

type PropertyImagesSectionProps = {
  brokerId: string
  propertyId: string
}

type UploadSlot = {
  localId: string
  name: string
  status: 'uploading' | 'error'
}

export function PropertyImagesSection({
  brokerId,
  propertyId,
}: PropertyImagesSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [images, setImages] = useState<PropertyImage[]>([])
  const [uploadQueue, setUploadQueue] = useState<UploadSlot[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<PropertyImage | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      setError(null)

      try {
        const data = await fetchPropertyImages(propertyId)
        if (active) setImages(data)
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Could not load photos.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [propertyId])

  async function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return

    setError(null)
    const files = Array.from(fileList)
    let nextSortOrder =
      images.length > 0 ? Math.max(...images.map((image) => image.sort_order)) + 1 : 0

    const slots: UploadSlot[] = files.map((file, idx) => ({
      localId: `${Date.now()}-${idx}`,
      name: file.name,
      status: 'uploading',
    }))
    setUploadQueue((curr) => [...curr, ...slots])

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const slot = slots[i]

      try {
        const uploaded = await uploadPropertyImage(
          brokerId,
          propertyId,
          file,
          nextSortOrder,
        )
        nextSortOrder += 1
        setImages((curr) => [...curr, uploaded])
        setUploadQueue((curr) => curr.filter((s) => s.localId !== slot.localId))
      } catch (err) {
        setUploadQueue((curr) =>
          curr.map((s) =>
            s.localId === slot.localId ? { ...s, status: 'error' } : s,
          ),
        )
        setError(err instanceof Error ? err.message : `Could not upload ${file.name}.`)
      }
    }

    if (inputRef.current) inputRef.current.value = ''
  }

  async function handleMakeCover(image: PropertyImage) {
    setBusyId(image.id)
    setError(null)
    try {
      const updated = await setPropertyCoverImage(images, image.id)
      setImages(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update cover photo.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setBusyId(target.id)
    setError(null)

    try {
      await deletePropertyImage(target)
      setImages((curr) => curr.filter((item) => item.id !== target.id))
      setPendingDelete(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove photo.')
    } finally {
      setBusyId(null)
    }
  }

  const uploading = uploadQueue.some((s) => s.status === 'uploading')

  return (
    <Card padding="lg" className="space-y-4">
      <div>
        <h2 className="text-[20px] font-bold text-[var(--ink)]">Photos</h2>
        <p className="mt-1 text-[16px] text-[var(--muted)]">
          First photo is the cover shown to customers.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => handleFilesSelected(event.target.files)}
      />

      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        className="pressable flex min-h-[112px] w-full flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed border-[var(--border)] bg-[#FAF8F5] px-4 py-6 text-[18px] font-semibold text-[var(--primary)] hover:border-[var(--primary)] disabled:opacity-60"
      >
        <CameraIcon className="h-7 w-7" />
        <span>{uploading ? 'Uploading photos…' : 'Add photos'}</span>
      </button>

      {error && (
        <p
          role="alert"
          className="rounded-[14px] border border-[#F5C2C0] bg-[var(--danger-bg)] px-4 py-3 text-[16px] font-medium text-[var(--danger)]"
        >
          {error}
        </p>
      )}

      {loading && <p className="text-[16px] text-[var(--muted)]">Loading photos…</p>}

      {(images.length > 0 || uploadQueue.length > 0) && (
        <ul className="grid grid-cols-3 gap-3">
          {images.map((image, index) => {
            const isCover = index === 0
            return (
              <li
                key={image.id}
                className="flex flex-col overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--surface)]"
              >
                <div className="relative aspect-square bg-[#ECE8E1]">
                  <img
                    src={image.public_url}
                    alt={image.alt_text ?? `Property photo ${index + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />

                  {isCover && (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[var(--primary)] px-2.5 py-0.5 text-[16px] font-semibold leading-tight text-white">
                      Cover
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={busyId === image.id}
                    onClick={() => setPendingDelete(image)}
                    aria-label="Remove photo"
                    className="pressable absolute top-1.5 right-1.5 inline-flex h-[40px] w-[40px] items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </div>

                {!isCover && (
                  <button
                    type="button"
                    disabled={busyId === image.id}
                    onClick={() => handleMakeCover(image)}
                    className="pressable min-h-[44px] w-full px-2 text-[16px] font-semibold text-[var(--primary)] hover:bg-[#F3EFE8] disabled:opacity-60"
                  >
                    {busyId === image.id ? 'Saving…' : 'Make cover'}
                  </button>
                )}
              </li>
            )
          })}

          {uploadQueue.map((slot) => (
            <li
              key={slot.localId}
              className="flex aspect-square flex-col items-center justify-center rounded-[14px] border border-[var(--border)] bg-[#F6F3EE] p-2 text-center"
            >
              {slot.status === 'uploading' ? (
                <>
                  <div className="skeleton-shimmer h-6 w-6 rounded-full" />
                  <span className="mt-2 truncate text-[16px] font-medium text-[var(--muted)]">
                    Uploading…
                  </span>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setUploadQueue((curr) =>
                      curr.filter((s) => s.localId !== slot.localId),
                    )
                  }
                  className="text-[16px] font-semibold text-[var(--danger)]"
                >
                  Failed ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove this photo?"
        message="This photo will be removed from the listing."
        confirmLabel="Remove"
        variant="danger"
        loading={pendingDelete ? busyId === pendingDelete.id : false}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </Card>
  )
}
