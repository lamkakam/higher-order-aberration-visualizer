import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Modal from '@mui/material/Modal';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface ImageResultPreviewProps {
  readonly imageUrl: string | undefined;
  readonly statusText: string;
  readonly isLoading: boolean;
  readonly error: string | undefined;
  readonly title: string;
  readonly altText: string;
}

interface PreviewableImageProps {
  readonly imageUrl: string;
  readonly title: string;
  readonly altText: string;
}

function PreviewableImage({ imageUrl, title, altText }: PreviewableImageProps) {
  const { t } = useTranslation();
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  return (
    <>
      <Box
        component="button"
        type="button"
        aria-label={t('results.openEnlarged', { title })}
        onClick={() => {
          setIsPreviewOpen(true);
        }}
        sx={{
          alignItems: 'center',
          appearance: 'none',
          bgcolor: 'transparent',
          border: 0,
          cursor: 'zoom-in',
          display: 'flex',
          height: '100%',
          justifyContent: 'center',
          p: 0,
          position: 'relative',
          width: '100%'
        }}
      >
        <Box
          component="img"
          src={imageUrl}
          alt={altText}
          sx={{ height: '100%', objectFit: 'contain', width: '100%' }}
        />
        <Box
          component="span"
          sx={{
            bgcolor: 'background.paper',
            borderRadius: 1,
            bottom: 8,
            color: 'text.secondary',
            display: 'flex',
            opacity: 0.85,
            p: 0.5,
            position: 'absolute',
            right: 8
          }}
        >
          <OpenInFullIcon sx={{ fontSize: 16 }} />
        </Box>
      </Box>
      <Modal
        open={isPreviewOpen}
        onClose={() => {
          setIsPreviewOpen(false);
        }}
        aria-label={t('results.enlargedDialog', { title })}
      >
        <Box
          role="dialog"
          aria-label={t('results.enlargedDialog', { title })}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsPreviewOpen(false);
            }
          }}
          sx={{
            alignItems: 'center',
            bgcolor: 'background.default',
            display: 'flex',
            inset: 0,
            justifyContent: 'center',
            p: 2,
            position: 'fixed'
          }}
        >
          <Box
            component="img"
            src={imageUrl}
            alt={altText}
            sx={{
              height: 'auto',
              maxHeight: 'calc(100vh - 2rem)',
              maxWidth: 'calc(100vw - 2rem)',
              objectFit: 'contain',
              width: 'auto'
            }}
          />
          <Button
            aria-label={t('results.closeEnlarged')}
            variant="contained"
            onClick={() => {
              setIsPreviewOpen(false);
            }}
            sx={{
              position: 'fixed',
              right: 16,
              top: 16
            }}
          >
            {t('results.closeEnlarged')}
          </Button>
        </Box>
      </Modal>
    </>
  );
}

function getPreviewImageUrl(
  imageUrl: string | undefined,
  error: string | undefined,
  isLoading: boolean
) {
  return imageUrl && !error && !isLoading ? imageUrl : undefined;
}

export function ImageResultPreview({
  imageUrl,
  statusText,
  isLoading,
  error,
  title,
  altText
}: ImageResultPreviewProps) {
  const { t } = useTranslation();
  const previewImageUrl = getPreviewImageUrl(imageUrl, error, isLoading);

  return (
    <Box
      sx={{
        alignItems: 'center',
        bgcolor: 'background.default',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        display: 'flex',
        height: '25vh',
        justifyContent: 'center',
        minHeight: 160,
        overflow: 'hidden'
      }}
    >
      {previewImageUrl ? (
        <PreviewableImage imageUrl={previewImageUrl} title={title} altText={altText} />
      ) : (
        <Typography color={error ? 'error' : 'text.secondary'}>
          {error ?? (isLoading ? t('status.preparingImage') : statusText)}
        </Typography>
      )}
    </Box>
  );
}
