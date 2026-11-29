import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { ErrorToast, SuccessToast } from '../Popups/Toast';

import './CopySecretButton.scss';

export type Secret = Readonly<{
  value: string;
  valueName: string;
}>;

type CopyKeyButtonProps = Readonly<{
  secret: Secret;
}>;

function CopyKeyButton({ secret }: CopyKeyButtonProps) {
  const copyKey = (): void => {
    navigator.clipboard
      .writeText(secret.value)
      .then(() => SuccessToast(`${secret.valueName} copied to clipboard.`))
      .catch(() => ErrorToast(`Could not copy ${secret.valueName.toLowerCase()} to clipboard.`));
  };

  return (
    <div className='copy-secret-button'>
      <button
        className='copy-button icon-button'
        aria-label='copy'
        type='button'
        onClick={() => copyKey()}
        title={`Copy ${secret.valueName.toLowerCase()} to clipboard.`}
      >
        <FontAwesomeIcon icon='copy' />
      </button>
    </div>
  );
}

export default CopyKeyButton;
