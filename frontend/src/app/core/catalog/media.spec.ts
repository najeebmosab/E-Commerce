import { pictureSet, smallPicture } from './media';

const URL = '/api/v1/media/0123.webp';

describe('picture sizes', () => {
  it('offers the narrower copies and the stored picture', () => {
    expect(pictureSet(URL, 1600)).toBe(
      `${URL}?w=320 320w, ${URL}?w=480 480w, ${URL}?w=800 800w, ${URL} 1600w`,
    );
  });

  it('never offers a copy as wide as the stored picture or wider', () => {
    expect(pictureSet(URL, 480)).toBe(`${URL}?w=320 320w, ${URL} 480w`);
    expect(pictureSet(URL, 200)).toBe(`${URL} 200w`);
  });

  it('offers only the narrow copies when the width is not known', () => {
    expect(pictureSet(URL, null)).toBe(`${URL}?w=320 320w, ${URL}?w=480 480w, ${URL}?w=800 800w`);
  });

  it('leaves other pictures alone', () => {
    expect(pictureSet('images/auth-hero.webp', 900)).toBeNull();
    expect(smallPicture('data:image/png;base64,x')).toBe('data:image/png;base64,x');
    expect(smallPicture(URL)).toBe(`${URL}?w=320`);
  });
});
