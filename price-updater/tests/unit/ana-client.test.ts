import { normalizeProducts } from '../../src/ana/client';

const anaGoldSample = {
  data: [
    {
      id: '96aca569-4b27-415e-98e2-3a657f871d14',
      title: 'آبشده',
      products: [
        {
          id: 'a13021e9-31b5-413f-897d-c6b7403fab65',
          title: 'ابشده نقدی فردا',
          buy_price: '77960000',
          sell_price: '77760000',
          updated_at: '08:59:57',
        },
        {
          id: '36390d7c-0476-4993-aaba-17456a8e0222',
          title: 'ابشده نقدی دوشنبه',
          buy_price: '78110000',
          sell_price: '77910000',
          updated_at: '09:00:20',
        },
      ],
    },
  ],
};

describe('normalizeProducts', () => {
  it('parses Ana Gold /products response with separate slugs per product', () => {
    const result = normalizeProducts(anaGoldSample);

    expect(result['abshode-naghdi-farda']).toMatchObject({
      buy_price: 77960000,
      sell_price: 77760000,
      title: 'ابشده نقدی فردا',
    });
    expect(result['abshode-naghdi-doshanbe']).toMatchObject({
      buy_price: 78110000,
      sell_price: 77910000,
      title: 'ابشده نقدی دوشنبه',
    });
    expect(Object.keys(result).sort()).toEqual([
      'abshode-naghdi-doshanbe',
      'abshode-naghdi-farda',
    ]);
  });

  it('maps flat product keys', () => {
    const result = normalizeProducts({
      abshode_farda: {
        buy_price: 77960000,
        sell_price: 77760000,
        updated_at: '08:59:57',
      },
    });
    expect(result.abshode_farda.buy_price).toBe(77960000);
  });
});
