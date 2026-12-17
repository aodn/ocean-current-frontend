export const imageExists = (url: string, timeoutMs?: number): Promise<boolean> =>
  new Promise((resolve) => {
    const image = new Image();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (exists: boolean) => {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(exists);
    };

    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    if (timeoutMs !== undefined) {
      timer = setTimeout(() => {
        finish(false);
        image.removeAttribute('src');
      }, timeoutMs);
    }
    image.decoding = 'async';
    image.src = url;
  });
