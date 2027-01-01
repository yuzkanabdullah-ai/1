(function (global) {
    'use strict';

    /**
     * Sanal kütüphane kitap kataloğu.
     * Yeni risale eklendiğinde buraya bir kayıt (ve varsa mealIndexPath / osmanlica) eklemek yeterlidir.
     */
    const BOOKS_CATALOG = [
        {
            id: 'sozler',
            title: 'Sözler',
            shortTitle: 'SÖZLER',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'kulliyat',
            parts: [
                'kutubhane/risaleler/sozler1.and',
                'kutubhane/risaleler/sozler2.and'
            ],
            fihristPath: 'kutubhane/risaleler/sozlerF.txt',
            mealIndexPath: 'kutubhane/meal/sozlerMealIndx.ind',
            osmanlica: {
                title: 'سوزلر',
                parts: [
                    'kutubhane/osrisaleler/ossozler1.and',
                    'kutubhane/osrisaleler/ossozler2.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/ossozlerF.txt'
            },
            coverTheme: 'burgundy',
            coverImage: 'covers/turkce_sozler.jpg',
            spineText: 'SÖZLER'
        },
        {
            id: 'lemalar',
            title: "Lem'alar",
            shortTitle: "LEM'ALAR",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'kulliyat',
            parts: [
                'kutubhane/risaleler/lemalar1.and',
                'kutubhane/risaleler/lemalar2.and'
            ],
            fihristPath: 'kutubhane/risaleler/lemalarF.txt',
            mealIndexPath: 'kutubhane/meal/lemalarMealIndx.ind',
            osmanlica: {
                title: 'لمعه‌لر',
                parts: [
                    'kutubhane/osrisaleler/oslemalar1.and',
                    'kutubhane/osrisaleler/oslemalar2.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/oslemalarF.txt'
            },
            coverTheme: 'emerald',
            coverImage: 'covers/turkce_lemalar.jpg',
            spineText: "LEM'ALAR"
        },
        {
            id: 'mektubat',
            title: 'Mektubat',
            shortTitle: 'MEKTUBAT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'kulliyat',
            parts: [
                'kutubhane/risaleler/mektubat1.and',
                'kutubhane/risaleler/mektubat2.and'
            ],
            fihristPath: 'kutubhane/risaleler/mektubatF.txt',
            mealIndexPath: 'kutubhane/meal/mektubatMealIndx.ind',
            osmanlica: {
                title: 'مكتوبات',
                parts: [
                    'kutubhane/osrisaleler/osmektubat1.and',
                    'kutubhane/osrisaleler/osmektubat2.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osmektubatF.txt'
            },
            coverTheme: 'navy',
            coverImage: 'covers/turkce_mektubat.jpg',
            spineText: 'MEKTUBAT'
        },
        {
            id: 'sualar',
            title: 'Şualar',
            shortTitle: 'ŞUÂLAR',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'kulliyat',
            parts: [
                'kutubhane/risaleler/sualar1.and',
                'kutubhane/risaleler/sualar2.and'
            ],
            fihristPath: 'kutubhane/risaleler/sualarF.txt',
            mealIndexPath: 'kutubhane/meal/sualarMealIndx.ind',
            osmanlica: {
                title: 'شعاعلر',
                parts: [
                    'kutubhane/osrisaleler/ossualar1.and',
                    'kutubhane/osrisaleler/ossualar2.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/ossualarF.txt'
            },
            coverTheme: 'crimson',
            coverImage: 'covers/turkce_sualar.jpg',
            spineText: 'ŞUÂLAR'
        },
        {
            id: 'isarat',
            title: "İşârâtü'l-İ'câz",
            shortTitle: "İŞÂRÂTÜ'L-İ'CÂZ",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'kulliyat',
            parts: [
                'kutubhane/risaleler/isarat.and'
            ],
            fihristPath: 'kutubhane/risaleler/isaratF.txt',
            mealIndexPath: 'kutubhane/meal/isaratMealIndx.ind',
            osmanlica: {
                title: 'إشارات الإعجاز',
                parts: [
                    'kutubhane/osrisaleler/osisarat.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osisaratF.txt'
            },
            coverTheme: 'teal',
            coverImage: 'covers/turkce_isarat_ul_icaz.jpg',
            spineText: "İŞÂRÂTÜ'L-İ'CÂZ"
        },
        {
            id: 'mesnevi',
            title: 'Mesnevî-i Nûriye',
            shortTitle: 'MESNEVÎ-İ NÛRİYE',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'kulliyat',
            parts: [
                'kutubhane/risaleler/mesnevi.and'
            ],
            fihristPath: 'kutubhane/risaleler/mesneviF.txt',
            mealIndexPath: 'kutubhane/meal/mesneviMealIndx.ind',
            osmanlica: {
                title: 'مثنوئِ النوريّه',
                parts: [
                    'kutubhane/osrisaleler/osmesnevi.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osmesneviF.txt'
            },
            coverTheme: 'plum',
            coverImage: 'covers/turkce_mesnevi_i_nuriye.jpg',
            spineText: 'MESNEVÎ-İ NÛRİYE'
        },
        {
            id: 'barla',
            title: 'Barla Lâhikası',
            shortTitle: 'BARLA LÂHİKASI',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'kulliyat',
            parts: [
                'kutubhane/risaleler/barla.and'
            ],
            fihristPath: 'kutubhane/risaleler/barlaF.txt',
            mealIndexPath: 'kutubhane/meal/barlaMealIndx.ind',
            osmanlica: {
                title: 'بارله لاحقه‌سى',
                parts: [
                    'kutubhane/osrisaleler/osbarla.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osbarlaF.txt'
            },
            coverTheme: 'emerald',
            coverImage: 'covers/turkce_barla_lahikasi.jpg',
            spineText: 'BARLA LÂHİKASI'
        },
        {
            id: 'asamusa',
            title: 'Asâ-yı Mûsa',
            shortTitle: 'ASÂ-YI MÛSA',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/asamusa.and'
            ],
            fihristPath: 'kutubhane/risaleler/asamusaF.txt',
            mealIndexPath: 'kutubhane/meal/asamusaMealIndx.ind',
            osmanlica: {
                title: 'عصاى موسى',
                parts: [
                    'kutubhane/osrisaleler/osasamusa.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osasamusaF.txt'
            },
            coverTheme: 'burgundy',
            coverImage: 'covers/turkce_asayi_musa.jpg',
            spineText: 'ASÂ-YI MÛSA'
        },
        {
            id: 'emirdag1',
            title: 'Emirdağ Lâhikası-1',
            shortTitle: 'EMİRDAĞ-1',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/emirdag1.and'
            ],
            fihristPath: 'kutubhane/risaleler/emirdag1F.txt',
            mealIndexPath: 'kutubhane/meal/emirdag1MealIndx.ind',
            osmanlica: {
                title: 'اميرداغ لاحقه‌سى ١',
                parts: [
                    'kutubhane/osrisaleler/osemirdag1.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osemirdag1F.txt'
            },
            coverTheme: 'navy',
            coverImage: 'covers/turkce_emirdag_lahikasi_1.jpg',
            spineText: 'EMİRDAĞ-1'
        },
        {
            id: 'emirdag2',
            title: 'Emirdağ Lâhikası-2',
            shortTitle: 'EMİRDAĞ-2',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/emirdag2.and'
            ],
            fihristPath: 'kutubhane/risaleler/emirdag2F.txt',
            mealIndexPath: 'kutubhane/meal/emirdag2MealIndx.ind',
            osmanlica: {
                title: 'اميرداغ لاحقه‌سى ٢',
                parts: [
                    'kutubhane/osrisaleler/osemirdag2.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osemirdag2F.txt'
            },
            coverTheme: 'crimson',
            coverImage: 'covers/turkce_emirdag_lahikasi_2.jpg',
            spineText: 'EMİRDAĞ-2'
        },
        {
            id: 'imanhak',
            title: 'İman Hakikatleri',
            shortTitle: 'İMAN HAKİKATLERİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/imanhak.and'
            ],
            fihristPath: 'kutubhane/risaleler/imanhakF.txt',
            mealIndexPath: 'kutubhane/meal/imanhakMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/iman_hakikatleri.jpg',
            spineText: 'İMAN HAKİKATLERİ'
        },
        {
            id: 'imankufur',
            title: 'İman ve Küfür Muvazeneleri',
            shortTitle: 'İMAN-KÜFÜR',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/imankufur.and'
            ],
            fihristPath: 'kutubhane/risaleler/imankufurF.txt',
            mealIndexPath: 'kutubhane/meal/imankufurMealIndx.ind',
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/turkce_iman_ve_kufur.jpg',
            spineText: 'İMAN-KÜFÜR'
        },
        {
            id: 'gencreh',
            title: 'Gençlik Rehberi',
            shortTitle: 'GENÇLİK REHBERİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/gencreh.and'
            ],
            fihristPath: 'kutubhane/risaleler/gencrehF.txt',
            mealIndexPath: 'kutubhane/meal/gencrehMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/genclik_rehberi.jpg',
            spineText: 'GENÇLİK REHBERİ'
        },
        {
            id: 'haknurlari',
            title: 'Hakikat Nurları',
            shortTitle: 'HAKİKAT NURLARI',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/haknurlari.and'
            ],
            fihristPath: 'kutubhane/risaleler/haknurlariF.txt',
            mealIndexPath: 'kutubhane/meal/haknurlariMealIndx.ind',
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/hakikat_nurlari.jpg',
            spineText: 'HAKİKAT NURLARI'
        },
        {
            id: 'hanimreh',
            title: 'Hanımlar Rehberi',
            shortTitle: 'HANIMLAR REHBERİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/hanimreh.and'
            ],
            fihristPath: 'kutubhane/risaleler/hanimrehF.txt',
            mealIndexPath: 'kutubhane/meal/hanimrehMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/hanimlar_rehberi.jpg',
            spineText: 'HANIMLAR REHBERİ'
        },
        {
            id: 'hasir',
            title: 'Haşir Risalesi',
            shortTitle: 'HAŞİR RİSALESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/hasir.and'
            ],
            fihristPath: 'kutubhane/risaleler/hasirF.txt',
            mealIndexPath: 'kutubhane/meal/hasirMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/hasir_risalesi.jpg',
            spineText: 'HAŞİR RİSALESİ'
        },
        {
            id: 'hastalar',
            title: 'Hastalar Risalesi',
            shortTitle: 'HASTALAR RİSALESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/hastalar.and'
            ],
            fihristPath: 'kutubhane/risaleler/hastalarF.txt',
            mealIndexPath: 'kutubhane/meal/hastalarMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/hastalar_risalesi.jpg',
            spineText: 'HASTALAR RİSALESİ'
        },
        {
            id: 'hizbkuran',
            title: "Hizbü'l-Kur'an",
            shortTitle: "HİZBÜ'L-KUR'AN",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'ezkar',
            bookSize: 'small',
            parts: [
                'kutubhane/risaleler/hizbkuran.and'
            ],
            fihristPath: 'kutubhane/risaleler/hizbkuranF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/hizbul_kuran.jpg',
            spineText: "HİZBÜ'L-KUR'AN"
        },
        {
            id: 'hizbulhakaik',
            title: "Hizbü'l-Hakaik",
            shortTitle: "HİZBÜ'L-HAKAİK",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'ezkar',
            bookSize: 'small',
            parts: [
                'kutubhane/risaleler/hizbulhakaik.and'
            ],
            fihristPath: 'kutubhane/risaleler/hizbulhakaikF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/hizbul_hakaik.jpg',
            spineText: "HİZBÜ'L-HAKAİK"
        },
        {
            id: 'hizmetreh',
            title: 'Hizmet Rehberi',
            shortTitle: 'HİZMET REHBERİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/hizmetreh.and'
            ],
            fihristPath: 'kutubhane/risaleler/hizmetrehF.txt',
            mealIndexPath: 'kutubhane/meal/hizmetrehMealIndx.ind',
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/hizmet_rehberi.jpg',
            spineText: 'HİZMET REHBERİ'
        },
        {
            id: 'hutbe',
            title: 'Hutbe-i Şâmiye',
            shortTitle: 'HUTBE-İ ŞÂMİYE',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/hutbe.and'
            ],
            fihristPath: 'kutubhane/risaleler/hutbeF.txt',
            mealIndexPath: 'kutubhane/meal/hutbeMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/hutbe_i_samiye.jpg',
            spineText: 'HUTBE-İ ŞÂMİYE'
        },
        {
            id: 'ictihad',
            title: 'İçtihad Risalesi',
            shortTitle: 'İÇTİHAD RİSALESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/ictihad.and'
            ],
            fihristPath: 'kutubhane/risaleler/ictihadF.txt',
            mealIndexPath: 'kutubhane/meal/ictihadMealIndx.ind',
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/ictihad_risalesi.jpg',
            spineText: 'İÇTİHAD RİSALESİ'
        },
        {
            id: 'ihlas',
            title: 'İhlas Risaleleri',
            shortTitle: 'İHLAS RİSALELERİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/ihlas.and'
            ],
            fihristPath: 'kutubhane/risaleler/ihlasF.txt',
            mealIndexPath: 'kutubhane/meal/ihlasMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/ihlas_risaleleri.jpg',
            spineText: 'İHLAS RİSALELERİ'
        },
        {
            id: 'ihtiyarlar',
            title: 'İhtiyarlar Risalesi',
            shortTitle: 'İHTİYARLAR RİSALESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/ihtiyarlar.and'
            ],
            fihristPath: 'kutubhane/risaleler/ihtiyarlarF.txt',
            mealIndexPath: 'kutubhane/meal/ihtiyarlarMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/ihtiyarlar_risalesi.jpg',
            spineText: 'İHTİYARLAR'
        },
        {
            id: 'kastamonu',
            title: 'Kastamonu Lâhikası',
            shortTitle: 'KASTAMONU',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/kastamonu.and'
            ],
            fihristPath: 'kutubhane/risaleler/kastamonuF.txt',
            mealIndexPath: 'kutubhane/meal/kastamonuMealIndx.ind',
            osmanlica: {
                title: 'قسطمونى لاحقه‌سى',
                parts: [
                    'kutubhane/osrisaleler/oskastamonu.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/oskastamonuF.txt'
            },
            coverTheme: 'burgundy',
            coverImage: 'covers/turkce_kastamonu_lahikasi.jpg',
            spineText: 'KASTAMONU'
        },
        {
            id: 'ksozler',
            title: 'Küçük Sözler',
            shortTitle: 'KÜÇÜK SÖZLER',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/ksozler.and'
            ],
            fihristPath: 'kutubhane/risaleler/ksozlerF.txt',
            mealIndexPath: 'kutubhane/meal/ksozlerMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/kucuk_sozler.jpg',
            spineText: 'KÜÇÜK SÖZLER'
        },
        {
            id: 'latifnukte',
            title: 'Latif Nükteler',
            shortTitle: 'LATİF NÜKTELER',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/latifnukte.and'
            ],
            fihristPath: 'kutubhane/risaleler/latifnukteF.txt',
            mealIndexPath: 'kutubhane/meal/latifnukteMealIndx.ind',
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/latif_nukteler.jpg',
            spineText: 'LATİF NÜKTELER'
        },
        {
            id: 'meyve',
            title: 'Meyve Risalesi',
            shortTitle: 'MEYVE RİSALESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/meyve.and'
            ],
            fihristPath: 'kutubhane/risaleler/meyveF.txt',
            mealIndexPath: 'kutubhane/meal/meyveMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/meyve_risalesi.jpg',
            spineText: 'MEYVE RİSALESİ'
        },
        {
            id: 'miftah',
            title: "Miftâhü'l-İman",
            shortTitle: "MİFTÂHÜ'L-İMAN",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/miftah.and'
            ],
            fihristPath: 'kutubhane/risaleler/miftahF.txt',
            mealIndexPath: 'kutubhane/meal/miftahMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/miftah_ul_iman.jpg',
            spineText: "MİFTÂHÜ'L-İMAN"
        },
        {
            id: 'mirackamer',
            title: "Mi'rac ve Şakk-ı Kamer",
            shortTitle: "Mİ'RAC & KAMER",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/mirackamer.and'
            ],
            fihristPath: 'kutubhane/risaleler/mirackamerF.txt',
            mealIndexPath: 'kutubhane/meal/mirackamerMealIndx.ind',
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/mirac_ve_sakk_i_kamer.jpg',
            spineText: "Mİ'RAC & KAMER"
        },
        {
            id: 'mirkatsunne',
            title: "Mirkatü's-Sünne",
            shortTitle: "MİRKATÜ'S-SÜNNE",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/mirkatsunne.and'
            ],
            fihristPath: 'kutubhane/risaleler/mirkatsunneF.txt',
            mealIndexPath: 'kutubhane/meal/mirkatsunneMealIndx.ind',
            osmanlica: null,
            coverTheme: 'gold-brown',
            coverImage: 'covers/mirkat_us_sunnet.jpg',
            spineText: "MİRKATÜ'S-SÜNNE"
        },
        {
            id: 'mucizatahmediye',
            title: "Mu'cizat-ı Ahmediye",
            shortTitle: "MU'CİZAT-I AHMEDİYE",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/mucizatahmediye.and'
            ],
            fihristPath: 'kutubhane/risaleler/mucizatahmediyeF.txt',
            mealIndexPath: 'kutubhane/meal/mucizatahmediyeMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/mucizat_i_ahmediye.jpg',
            spineText: "MU'CİZAT-I AHMEDİYE"
        },
        {
            id: 'mucizatkuraniye',
            title: "Mu'cizat-ı Kur'aniye",
            shortTitle: "MU'CİZAT-I KUR'ANİYE",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/mucizatkuraniye.and'
            ],
            fihristPath: 'kutubhane/risaleler/mucizatkuraniyeF.txt',
            mealIndexPath: 'kutubhane/meal/mucizatkuraniyeMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/mucizat_i_kuraniye.jpg',
            spineText: "MU'CİZAT-I KUR'ANİYE"
        },
        {
            id: 'muhakemat',
            title: 'Muhâkemat',
            shortTitle: 'MUHÂKEMAT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/muhakemat.and'
            ],
            fihristPath: 'kutubhane/risaleler/muhakematF.txt',
            mealIndexPath: 'kutubhane/meal/muhakematMealIndx.ind',
            osmanlica: {
                title: 'محاكمات',
                parts: [
                    'kutubhane/osrisaleler/osmuhakemat.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osmuhakematF.txt'
            },
            coverTheme: 'navy',
            coverImage: 'covers/turkce_muhakemat.jpg',
            spineText: 'MUHÂKEMAT'
        },
        {
            id: 'munacat',
            title: 'Münâcat',
            shortTitle: 'MÜNÂCAT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/munacat.and'
            ],
            fihristPath: 'kutubhane/risaleler/munacatF.txt',
            mealIndexPath: 'kutubhane/meal/munacatMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/munacat.jpg',
            spineText: 'MÜNÂCAT'
        },
        {
            id: 'munazarat',
            title: 'Münâzarat',
            shortTitle: 'MÜNÂZARAT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/munazarat.and'
            ],
            fihristPath: 'kutubhane/risaleler/munazaratF.txt',
            mealIndexPath: 'kutubhane/meal/munazaratMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/munazarat.jpg',
            spineText: 'MÜNÂZARAT'
        },
        {
            id: 'nuralemi',
            title: 'Nur Âleminin Bir Anahtarı',
            shortTitle: 'NUR ÂLEMİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/nuralemi.and'
            ],
            fihristPath: 'kutubhane/risaleler/nuralemiF.txt',
            mealIndexPath: 'kutubhane/meal/nuralemiMealIndx.ind',
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/nur_aleminin_bir_anahtari.jpg',
            spineText: 'NUR ÂLEMİ'
        },
        {
            id: 'nurcesme',
            title: 'Nur Çeşmesi',
            shortTitle: 'NUR ÇEŞMESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/nurcesme.and'
            ],
            fihristPath: 'kutubhane/risaleler/nurcesmeF.txt',
            mealIndexPath: 'kutubhane/meal/nurcesmeMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/nur_cesmesi.jpg',
            spineText: 'NUR ÇEŞMESİ'
        },
        {
            id: 'nurilkka',
            title: "Nur'un İlk Kapısı",
            shortTitle: "NUR'UN İLK KAPISI",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/nurilkka.and'
            ],
            fihristPath: 'kutubhane/risaleler/nurilkkaF.txt',
            mealIndexPath: 'kutubhane/meal/nurilkkaMealIndx.ind',
            osmanlica: null,
            coverTheme: 'gold-brown',
            coverImage: 'covers/nurun_ilk_kapisi.jpg',
            spineText: "NUR'UN İLK KAPISI"
        },
        {
            id: 'sunuhat',
            title: 'Sünûhat-Tulûat-İşârat',
            shortTitle: 'SÜNÛHAT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/sunuhat.and'
            ],
            fihristPath: 'kutubhane/risaleler/sunuhatF.txt',
            mealIndexPath: 'kutubhane/meal/sunuhatMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/sunuhat_tuluat_isarat.jpg',
            spineText: 'SÜNÛHAT'
        },
        {
            id: 'tabiat',
            title: 'Tabiat Risalesi',
            shortTitle: 'TABİAT RİSALESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/tabiat.and'
            ],
            fihristPath: 'kutubhane/risaleler/tabiatF.txt',
            mealIndexPath: 'kutubhane/meal/tabiatMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/tabiat_risalesi.jpg',
            spineText: 'TABİAT RİSALESİ'
        },
        {
            id: 'tarihce',
            title: 'Tarihçe-i Hayat',
            shortTitle: 'TARİHÇE-İ HAYAT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/tarihce1.and',
                'kutubhane/risaleler/tarihce2.and'
            ],
            fihristPath: 'kutubhane/risaleler/tarihceF.txt',
            mealIndexPath: 'kutubhane/meal/tarihceMealIndx.ind',
            osmanlica: {
                title: 'تاريخچۀ حيات',
                parts: [
                    'kutubhane/osrisaleler/ostarihce1.and',
                    'kutubhane/osrisaleler/ostarihce2.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/ostarihceF.txt'
            },
            coverTheme: 'navy',
            coverImage: 'covers/turkce_tarihce_i_hayat.jpg',
            spineText: 'TARİHÇE-İ HAYAT'
        },
        {
            id: 'tilsimlar',
            title: 'Tılsımlar Mecmuası',
            shortTitle: 'TILSIMLAR',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/tilsimlar.and'
            ],
            fihristPath: 'kutubhane/risaleler/tilsimlarF.txt',
            mealIndexPath: 'kutubhane/meal/tilsimlarMealIndx.ind',
            osmanlica: {
                title: 'طلسمار مجموعه‌سى',
                parts: [
                    'kutubhane/osrisaleler/ostilsimlar.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/ostilsimlarF.txt'
            },
            coverTheme: 'plum',
            coverImage: 'covers/turkce_tilsimlar.jpg',
            spineText: 'TILSIMLAR'
        },
        {
            id: 'tr_rumuzat',
            title: 'Rumûzât-ı Semâniye',
            shelfSortTitle: "Yirmi Dokuzuncu Mektub'un İkinci Makamı",
            shortTitle: 'RUMÛZÂT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/tr_rumuzat.and'
            ],
            fihristPath: 'kutubhane/risaleler/tr_rumuzatF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'gold-brown',
            coverImage: 'covers/turkce_rumuzat_i_semaniye.jpg',
            spineText: 'RUMÛZÂT'
        },
        {
            id: 'uhuvvet',
            title: 'Uhuvvet Risalesi',
            shortTitle: 'UHUVVET RİSALESİ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/uhuvvet.and'
            ],
            fihristPath: 'kutubhane/risaleler/uhuvvetF.txt',
            mealIndexPath: 'kutubhane/meal/uhuvvetMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/uhuvvet_risalesi.jpg',
            spineText: 'UHUVVET RİSALESİ'
        },
        {
            id: 'yirmiuc',
            title: 'Yirmiüçüncü Söz',
            shortTitle: '23. SÖZ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/yirmiuc.and'
            ],
            fihristPath: 'kutubhane/risaleler/yirmiucF.txt',
            mealIndexPath: 'kutubhane/meal/yirmiucMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/yirmiucuncu_soz.jpg',
            spineText: '23. SÖZ'
        },
        {
            id: 'zerre',
            title: 'Ene ve Zerre Risalesi',
            shortTitle: 'ENE VE ZERRE',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/zerre.and'
            ],
            fihristPath: 'kutubhane/risaleler/zerreF.txt',
            mealIndexPath: 'kutubhane/meal/zerreMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/ene_ve_zerre_risalesi.jpg',
            spineText: 'ENE VE ZERRE'
        },
        {
            id: 'zuhretunnur',
            title: "Zühretü'n-Nur",
            shortTitle: "ZÜHRETÜ'N-NUR",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/zuhretunnur.and'
            ],
            fihristPath: 'kutubhane/risaleler/zuhretunnurF.txt',
            mealIndexPath: 'kutubhane/meal/zuhretunnurMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/zuhretunnur.jpg',
            spineText: "ZÜHRETÜ'N-NUR"
        },
        {
            id: 'zulfikar',
            title: 'Zülfikar',
            shortTitle: 'ZÜLFİKAR',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/zulfikar1.and',
                'kutubhane/risaleler/zulfikar2.and'
            ],
            fihristPath: 'kutubhane/risaleler/zulfikarF.txt',
            mealIndexPath: null,
            osmanlica: {
                title: 'ذوالفقار',
                parts: [
                    'kutubhane/osrisaleler/oszulfikar1.and',
                    'kutubhane/osrisaleler/oszulfikar2.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/oszulfikarF.txt'
            },
            coverTheme: 'navy',
            coverImage: 'covers/turkce_zulfikar.jpg',
            spineText: 'ZÜLFİKAR'
        },
        {
            id: 'abed',
            title: 'Âsâr-ı Bedîiyye',
            shortTitle: 'ÂSÂR-I BEDÎİYYE',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/abed1.and',
                'kutubhane/risaleler/abed2.and'
            ],
            fihristPath: 'kutubhane/risaleler/abedF.txt',
            mealIndexPath: 'kutubhane/meal/abedMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/turkce_asar_i_bediiyye.jpg',
            spineText: 'ÂSÂR-I BEDÎİYYE'
        },
        {
            id: 'bcevab',
            title: 'Bedîüzzaman Cevab Veriyor',
            shortTitle: 'CEVAB VERİYOR',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/bcevab.and'
            ],
            fihristPath: 'kutubhane/risaleler/bcevabF.txt',
            mealIndexPath: 'kutubhane/meal/bcevabMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/bediuzzaman_cevap_veriyor.jpg',
            spineText: 'CEVAB VERİYOR'
        },
        {
            id: 'fihrist',
            title: 'Fihrist Risalesi',
            shortTitle: 'FİHRİST',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/fihrist.and'
            ],
            fihristPath: 'kutubhane/risaleler/fihristF.txt',
            mealIndexPath: null,
            osmanlica: {
                title: 'فهرست رساله‌سى',
                parts: [
                    'kutubhane/osrisaleler/osfihrist.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osfihristF.txt'
            },
            coverTheme: 'teal',
            coverImage: 'covers/turkce_fihrist.jpg',
            spineText: 'FİHRİST'
        },
        {
            id: 'konferans',
            title: 'Konferans',
            shortTitle: 'KONFERANS',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/konferans.and'
            ],
            fihristPath: 'kutubhane/risaleler/konferansF.txt',
            mealIndexPath: 'kutubhane/meal/konferansMealIndx.ind',
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/konferans.jpg',
            spineText: 'KONFERANS'
        },
        {
            id: 'nimet',
            title: 'Nimet-i İslâm',
            shortTitle: 'NİMET-İ İSLÂM',
            author: 'Mehmed Zihnî Efendi',
            subtitle: 'Mufassal İlmihal',
            category: 'islam_fikhi',
            parts: [
                'kutubhane/risaleler/nimet1.and',
                'kutubhane/risaleler/nimet2.and'
            ],
            fihristPath: 'kutubhane/risaleler/nimetF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/nimet_i_islam.jpg',
            spineText: 'NİMET-İ İSLÂM'
        },
        {
            id: 'tesbihat',
            title: 'Namaz Tesbihatı',
            shortTitle: 'TESBİHAT',
            author: 'Risale-i Nur Külliyatı',
            subtitle: 'Namaz Tesbihatı',
            category: 'ezkar',
            bookSize: 'small',
            parts: [
                'kutubhane/risaleler/tesbihat.and'
            ],
            fihristPath: 'kutubhane/risaleler/tesbihatF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/tesbihat.jpg',
            spineText: 'TESBİHAT'
        },
        {
            id: 'otuzuc',
            title: 'Otuzüç Pencere',
            shortTitle: 'OTUZÜÇ PENCERE',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/otuzuc.and'
            ],
            fihristPath: 'kutubhane/risaleler/otuzucF.txt',
            mealIndexPath: 'kutubhane/meal/otuzucMealIndx.ind',
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/otuzuc_pencere.jpg',
            spineText: 'OTUZÜÇ PENCERE'
        },
        {
            id: 'rahmetsefkat',
            title: 'Rahmet ve Şefkat İlâçları',
            shortTitle: 'RAHMET & ŞEFKAT',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/rahmetsefkat.and'
            ],
            fihristPath: 'kutubhane/risaleler/rahmetsefkatF.txt',
            mealIndexPath: 'kutubhane/meal/rahmetsefkatMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/rahmet_ve_sefkat_ilaclari.jpg',
            spineText: 'RAHMET VE ŞEFKAT'
        },
        {
            id: 'ramazan',
            title: 'Ramazan, İktisad, Şükür Risaleleri',
            shortTitle: 'RAMAZAN-İKTİSAD',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/ramazan.and'
            ],
            fihristPath: 'kutubhane/risaleler/ramazanF.txt',
            mealIndexPath: 'kutubhane/meal/ramazanMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/ramazan_iktisat_sukur.jpg',
            spineText: 'RAMAZAN-İKTİSAD'
        },
        {
            id: 'siracnur',
            title: "Siracü'n-Nur",
            shortTitle: "SİRACÜ'N-NUR",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/siracnur.and'
            ],
            fihristPath: 'kutubhane/risaleler/siracnurF.txt',
            mealIndexPath: null,
            osmanlica: {
                title: 'سراج النور',
                parts: [
                    'kutubhane/osrisaleler/ossiracnur.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/ossiracnurF.txt'
            },
            coverTheme: 'teal',
            coverImage: 'covers/turkce_siracun_nur.jpg',
            spineText: "SİRACÜ'N-NUR"
        },
        {
            id: 'stgayb',
            title: 'Sikke-i Tasdik-i Gaybî',
            shortTitle: 'SİKKE-İ TASDİK-İ GAYBÎ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/stgayb.and'
            ],
            fihristPath: 'kutubhane/risaleler/stgaybF.txt',
            mealIndexPath: 'kutubhane/meal/stgaybMealIndx.ind',
            osmanlica: {
                title: 'سكّهِٔ تصديقِ غيبى',
                parts: [
                    'kutubhane/osrisaleler/osstgayb.and'
                ],
                fihristPath: 'kutubhane/osrisaleler/osstgaybF.txt'
            },
            coverTheme: 'plum',
            coverImage: 'covers/turkce_sikke_i_tasdik_i_gaybi.jpg',
            spineText: 'SİKKE-İ TASDİK-İ GAYBÎ'
        },
        {
            id: 'ayetkubra',
            title: "Âyetü'l-Kübra",
            shortTitle: "ÂYETÜ'L-KÜBRA",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/ayetkubra.and'
            ],
            fihristPath: 'kutubhane/risaleler/ayetkubraF.txt',
            mealIndexPath: 'kutubhane/meal/ayetkubraMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/ayet_ul_kubra.jpg',
            spineText: "ÂYETÜ'L-KÜBRA"
        },
        {
            id: 'cevsen',
            title: "Cevşenü'l-Kebîr",
            shortTitle: "CEVŞENÜ'L-KEBÎR",
            author: 'Risale-i Nur Külliyatı',
            subtitle: 'Cevşen-ül Kebir',
            category: 'ezkar',
            bookSize: 'small',
            parts: [
                'kutubhane/risaleler/cevsen.and'
            ],
            fihristPath: 'kutubhane/risaleler/cevsenF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/cevsenul_kebir.jpg',
            spineText: "CEVŞENÜ'L-KEBÎR"
        },
        {
            id: 'cevsenmeal',
            title: 'Mealli Cevşen',
            shortTitle: 'MEALLİ CEVŞEN',
            author: 'Hoca Sabri Efendi',
            subtitle: "Cevşenü'l-Kebîr Meali",
            category: 'ezkar',
            bookSize: 'small',
            parts: [
                'kutubhane/risaleler/cevsenmeal.and'
            ],
            fihristPath: 'kutubhane/risaleler/cevsenmealF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/mealli_cevsen.jpg',
            spineText: 'MEALLİ CEVŞEN'
        },
        {
            id: 'dvan',
            title: 'Divan-ı Harb-i Örfî',
            shortTitle: 'DİVAN-I HARB-İ ÖRFÎ',
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/dvan.and'
            ],
            fihristPath: 'kutubhane/risaleler/dvanF.txt',
            mealIndexPath: 'kutubhane/meal/dvanMealIndx.ind',
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/divan_i_harb_i_orfi.jpg',
            spineText: 'DİVAN-I HARB-İ ÖRFÎ'
        },
        {
            id: 'elhuccet',
            title: "El-Hüccetü'z-Zehra",
            shortTitle: "EL-HÜCCETÜ'Z-ZEHRA",
            author: 'Bediüzzaman Said Nursî',
            subtitle: 'Risale-i Nur Külliyatı',
            category: 'diger',
            parts: [
                'kutubhane/risaleler/elhuccet.and'
            ],
            fihristPath: 'kutubhane/risaleler/elhuccetF.txt',
            mealIndexPath: 'kutubhane/meal/elhuccetMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/elhuccet_uz_zehra.jpg',
            spineText: "EL-HÜCCETÜ'Z-ZEHRA"
        },
        {
            id: 'bilmen_talu',
            title: 'Büyük İslam İlmihali',
            shortTitle: 'BÜYÜK İSLAM İLMİHALİ',
            author: 'Ömer Nasuhi Bilmen',
            subtitle: 'Büyük İslâm İlmihali',
            category: 'islam_fikhi',
            bookSize: 'large',
            parts: [
                'kutubhane/risaleler/bilmen_talu1.and',
                'kutubhane/risaleler/bilmen_talu2.and'
            ],
            fihristPath: 'kutubhane/risaleler/bilmen_taluF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/buyuk_islam_ilmihali.jpg',
            spineText: 'BÜYÜK İSLAM İLMİHALİ'
        },
        {
            id: 'safii',
            title: 'Büyük Şâfiî İlmihali',
            shortTitle: 'ŞÂFİÎ İLMİHALİ',
            author: 'Halil Günenç',
            subtitle: 'Büyük Şâfiî İlmihali',
            category: 'islam_fikhi',
            parts: [
                'kutubhane/risaleler/safii1.and',
                'kutubhane/risaleler/safii2.and'
            ],
            fihristPath: 'kutubhane/risaleler/safiiF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/safi_ilmihali.jpg',
            spineText: 'ŞÂFİÎ İLMİHALİ'
        },
        {
            id: 'celcelutiye',
            title: 'Celcelûtiye Kasidesi',
            shortTitle: 'CELCELÛTİYE',
            author: 'İmam Ali (r.a.)',
            subtitle: 'Kasîde-i Celcelûtiye',
            category: 'ezkar',
            bookSize: 'small',
            parts: [
                'kutubhane/risaleler/celcelutiye.and'
            ],
            fihristPath: 'kutubhane/risaleler/celcelutiyeF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/celcelutiye.jpg',
            spineText: 'CELCELÛTİYE'
        },
        {
            id: 'ayet_hadis',
            title: 'Âyet ve Hadisler',
            shortTitle: 'ÂYET VE HADİSLER',
            author: 'Risale-i Nur Meâlleri',
            subtitle: 'Ayet ve Hadisler',
            category: 'ezkar',
            parts: [
                'kutubhane/risaleler/ayet_hadis1.and',
                'kutubhane/risaleler/ayet_hadis2.and'
            ],
            fihristPath: 'kutubhane/risaleler/ayet_hadisF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/ayet_ve_hadisler.jpg',
            spineText: 'ÂYET VE HADİSLER'
        },
        {
            id: 'kuran',
            title: "Kur'an-ı Kerim",
            shortTitle: "KUR'AN-I KERİM",
            author: 'Kelâm-ı Kadîm',
            subtitle: "Kur'an-ı Kerim (Arapça)",
            category: 'kuran',
            parts: [
                'kutubhane/kuran/kuran.and'
            ],
            fihristPath: 'kutubhane/kuran/kuranF.txt',
            fihristTabs: [
                { id: 'order', label: "Kur'an Sırası", path: 'kutubhane/kuran/kuranF.txt', mode: 'anchors' },
                { id: 'alpha', label: 'Harf Sırası', path: 'kutubhane/kuran/kuranF2.txt', mode: 'alpha' },
                { id: 'cuz', label: 'Cüz / Hizb', path: 'kutubhane/kuran/kuranC.txt', mode: 'cuz' }
            ],
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/kuran.png',
            spineText: "KUR'AN-I KERİM"
        },
        {
            id: 'kuranmeal',
            title: "Kur'an-ı Kerim Meali",
            shortTitle: "KUR'AN MEALİ",
            author: 'Türkiye Diyanet Vakfı',
            subtitle: 'Açıklamalı Kur’an-ı Kerim Meali',
            category: 'kuran',
            parts: [
                'kutubhane/kuran/kuranmeal21.and',
                'kutubhane/kuran/kuranmeal22.and',
                'kutubhane/kuran/kuranmeal23.and'
            ],
            fihristPath: 'kutubhane/kuran/kuranF.txt',
            fihristTabs: [
                { id: 'order', label: "Kur'an Sırası", path: 'kutubhane/kuran/kuranF.txt', mode: 'anchors' },
                { id: 'alpha', label: 'Harf Sırası', path: 'kutubhane/kuran/kuranF2.txt', mode: 'alpha' },
                { id: 'cuz', label: 'Cüz / Hizb', path: 'kutubhane/kuran/kuranC.txt', mode: 'cuz' }
            ],
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/meal.png',
            spineText: "KUR'AN MEALİ"
        },
        {
            id: 'muhtarul_ehadis',
            title: "Muhtârü'l-Ehâdîs",
            shortTitle: "MUHTÂRÜ'L-EHÂDÎS",
            author: 'Seyyid Ahmed el-Hâşimî',
            subtitle: 'مختار الأحاديث النبوية والحكم المحمدية',
            category: 'sunnet',
            rtlBook: false,
            uniformArabic: false,
            hadisArabicStyle: true,
            parts: [
                'kutubhane/sunnet/muhtarul_ehadis.and'
            ],
            fihristPath: 'kutubhane/sunnet/muhtarul_ehadisF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/muhtarul-ehadis.jpg',
            spineText: "MUHTÂRÜ'L-EHÂDÎS"
        },
        {
            id: 'beyzavi',
            title: 'Tefsir-i Beyzâvî',
            shortTitle: 'TEFSİR-İ BEYZÂVÎ',
            author: 'Kâdî Beyzâvî',
            subtitle: 'تفسير البيضاوي = أنوار التنزيل وأسرار التأويل',
            category: 'tefsir',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/tefsirler/beyzavi.and'
            ],
            fihristPath: 'kutubhane/tefsirler/beyzaviF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/beyzavi.jpg',
            spineText: 'TEFSİR-İ BEYZÂVÎ'
        },
        {
            id: 'celaleyn',
            title: 'Tefsir-i Celâleyn',
            shortTitle: 'TEFSİR-İ CELÂLEYN',
            author: 'Mahallî & Suyûtî',
            subtitle: 'تفسير الجلالين',
            category: 'tefsir',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/tefsirler/celaleyn.and'
            ],
            fihristPath: 'kutubhane/tefsirler/celaleynF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/celaleyn.jpg',
            spineText: 'TEFSİR-İ CELÂLEYN'
        },
        {
            id: 'fethulbari',
            title: "Fethu'l-Bârî (İbn Hacer)",
            shortTitle: "FETHU'L-BÂRÎ",
            author: 'İbn Hacer el-Askalânî',
            subtitle: 'فتح الباري شرح صحيح البخاري',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/fethulbari1.and',
                'kutubhane/hadis_serhleri/fethulbari2.and',
                'kutubhane/hadis_serhleri/fethulbari3.and',
                'kutubhane/hadis_serhleri/fethulbari4.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/fethulbariF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/fethul-bari.jpg',
            spineText: "FETHU'L-BÂRÎ"
        },
        {
            id: 'nevevi_muslim',
            title: "Sahih-i Müslim Şerhü'n-Nevevî",
            shortTitle: "ŞERHÜ'N-NEVEVÎ",
            author: 'İmam Nevevî',
            subtitle: 'المنهاج شرح صحيح مسلم بن الحجاج',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/nevevi_muslim1.and',
                'kutubhane/hadis_serhleri/nevevi_muslim2.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/nevevi_muslimF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/nevevi-muslim.jpg',
            spineText: "ŞERHÜ'N-NEVEVÎ"
        },
        {
            id: 'bezlul_mehud',
            title: "Bezlü'l-Mechûd (Ebû Dâvûd Şerhi)",
            shortTitle: "BEZLÜ'L-MECHÛD",
            author: 'Halîl Ahmed es-Sehârenfûrî',
            subtitle: 'بذل المجهود في حل سنن أبي داود',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/bezlul_mehud1.and',
                'kutubhane/hadis_serhleri/bezlul_mehud2.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/bezlul_mehudF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/bezlul-mehud.jpg',
            spineText: "BEZLÜ'L-MECHÛD"
        },
        {
            id: 'tuhfetul_ahvezi',
            title: "Tuhfetü'l-Ahvezî (Tirmizî Şerhi)",
            shortTitle: "TUHFETÜ'L-AHVEZÎ",
            author: 'Abdurrahman el-Mübârekfûrî',
            subtitle: 'تحفة الأحوذي بشرح جامع الترمذي',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/tuhfetul_ahvezi1.and',
                'kutubhane/hadis_serhleri/tuhfetul_ahvezi2.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/tuhfetul_ahveziF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/tuhfetul-ahvezi.jpg',
            spineText: "TUHFETÜ'L-AHVEZÎ"
        },
        {
            id: 'zehiretul_ukba',
            title: "Zehîretü'l-Ukbâ (Nesâî Şerhi)",
            shortTitle: "ZEHÎRETÜ'L-UKBÂ",
            author: 'Muhammed b. Ali el-İsyûbî',
            subtitle: 'ذخيرة العقبى في شرح المجتبى',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/zehiretul_ukba1.and',
                'kutubhane/hadis_serhleri/zehiretul_ukba2.and',
                'kutubhane/hadis_serhleri/zehiretul_ukba3.and',
                'kutubhane/hadis_serhleri/zehiretul_ukba4.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/zehiretul_ukbaF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/zehiretul-ukba.jpg',
            spineText: "ZEHÎRETÜ'L-UKBÂ"
        },
        {
            id: 'misbahuz_zucace',
            title: "Misbâhu'z-Zücâce (İbn Mâce Zevâidi)",
            shortTitle: "MİSBÂHU'Z-ZÜCÂCE",
            author: 'Ahmed b. Ebî Bekr el-Bûsîrî',
            subtitle: 'مصباح الزجاجة في زوائد ابن ماجه',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/misbahuz_zucace.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/misbahuz_zucaceF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/misbahuz-zucace.jpg',
            spineText: "MİSBÂHU'Z-ZÜCÂCE"
        },
        {
            id: 'mesarikul_envar',
            title: "Meşâriku'l-Envâr (Kâdî İyâz)",
            shortTitle: "MEŞÂRİKU'L-ENVÂR",
            author: 'Kâdî İyâz el-Yahsubî',
            subtitle: 'مشارق الأنوار على صحاح الآثار',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/mesarikul_envar.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/mesarikul_envarF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/mesarikul-envar.jpg',
            spineText: "MEŞÂRİKU'L-ENVÂR"
        },
        {
            id: 'fethul_mennan',
            title: "Fethu'l-Mennân (Dârimî Şerhi)",
            shortTitle: "FETHU'L-MENNÂN",
            author: 'Nebîl b. Hâşim el-Gamrî',
            subtitle: 'فتح المنان شرح وتحقيق كتاب الدارمي',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/fethul_mennan1.and',
                'kutubhane/hadis_serhleri/fethul_mennan2.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/fethul_mennanF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/fethul-mennan.jpg',
            spineText: "FETHU'L-MENNÂN"
        },
        {
            id: 'et_temhid',
            title: "et-Temhîd (Muvatta Şerhi)",
            shortTitle: "ET-TEMHÎD",
            author: 'İbn Abdilberr el-Kurtubî',
            subtitle: 'التمهيد لما في الموطأ من المعاني والأسانيد',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/et_temhid1.and',
                'kutubhane/hadis_serhleri/et_temhid2.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/et_temhidF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/et-temhid.jpg',
            spineText: "ET-TEMHÎD"
        },
        {
            id: 'fethur_rabbani',
            title: "el-Fethu'r-Rabbânî (Müsned Şerhi)",
            shortTitle: "EL-FETHU'R-RABBÂNÎ",
            author: 'Ahmed el-Bennâ es-Sââtî',
            subtitle: 'الفتح الرباني لترتيب مسند الإمام أحمد',
            category: 'hadis_serh',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/hadis_serhleri/fethur_rabbani1.and',
                'kutubhane/hadis_serhleri/fethur_rabbani2.and'
            ],
            fihristPath: 'kutubhane/hadis_serhleri/fethur_rabbaniF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/fethur-rabbani.jpg',
            spineText: "EL-FETHU'R-RABBÂNÎ"
        },
        {
            id: 'tantavi',
            title: "et-Tefsîrü'l-Vasît (Tantâvî)",
            shortTitle: 'TEFSÎR-İ TANTÂVÎ',
            author: 'Muhammed Seyyid Tantâvî',
            subtitle: 'التفسير الوسيط للقرآن الكريم',
            category: 'tefsir',
            rtlBook: true,
            uniformArabic: true,
            parts: [
                'kutubhane/tefsirler/tantavi1.and',
                'kutubhane/tefsirler/tantavi2.and'
            ],
            fihristPath: 'kutubhane/tefsirler/tantaviF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/tefsirul-vesit.jpg',
            spineText: 'TEFSÎR-İ TANTÂVÎ'
        },
        // ==================== OSMANLICA KİTAPLAR (7. RAF) ====================
        {
            id: 'ossozler',
            title: 'Sözler (Osmanlıca)',
            shortTitle: 'سوزلر',
            author: 'Sözler',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/ossozler1.and',
                'kutubhane/osrisaleler/ossozler2.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/ossozlerF.txt',
            mealIndexPath: 'kutubhane/meal/ossozlerMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/sozler.jpg',
            spineText: 'سوزلر'
        },
        {
            id: 'oslemalar',
            title: "Lem'alar (Osmanlıca)",
            shortTitle: 'لمعه‌لر',
            author: "Lem'alar",
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/oslemalar1.and',
                'kutubhane/osrisaleler/oslemalar2.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/oslemalarF.txt',
            mealIndexPath: 'kutubhane/meal/oslemalarMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/lemalar.jpg',
            spineText: 'لمعه‌لر'
        },
        {
            id: 'osmektubat',
            title: 'Mektubat (Osmanlıca)',
            shortTitle: 'مكتوبات',
            author: 'Mektubat',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osmektubat1.and',
                'kutubhane/osrisaleler/osmektubat2.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osmektubatF.txt',
            mealIndexPath: 'kutubhane/meal/osmektubatMealIndx.ind',
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/mektubat.jpg',
            spineText: 'مكتوبات'
        },
        {
            id: 'ossualar',
            title: 'Şualar (Osmanlıca)',
            shortTitle: 'شعاعلر',
            author: 'Şualar',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/ossualar1.and',
                'kutubhane/osrisaleler/ossualar2.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/ossualarF.txt',
            mealIndexPath: 'kutubhane/meal/ossualarMealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/sualar.jpg',
            spineText: 'شعاعلر'
        },
        {
            id: 'osisarat',
            title: "İşârâtü'l-İ'câz (Osmanlıca)",
            shortTitle: 'إشارات الإعجاز',
            author: "İşârâtü'l-İ'câz",
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osisarat.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osisaratF.txt',
            mealIndexPath: 'kutubhane/meal/osisaratMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/isaratul_icaz.jpg',
            spineText: 'إشارات الإعجاز'
        },
        {
            id: 'osmesnevi',
            title: 'Mesnevî-i Nûriye (Osmanlıca)',
            shortTitle: 'مثنوئِ النوريّه',
            author: 'Mesnevî-i Nûriye',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osmesnevi.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osmesneviF.txt',
            mealIndexPath: 'kutubhane/meal/osmesneviMealIndx.ind',
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/mesnevi_i_nuriye.jpg',
            spineText: 'مثنوئِ النوريّه'
        },
        {
            id: 'osbarla',
            title: 'Barla Lâhikası (Osmanlıca)',
            shortTitle: 'بارلا لاحقه‌سى',
            author: 'Barla Lâhikası',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osbarla.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osbarlaF.txt',
            mealIndexPath: 'kutubhane/meal/osbarlaMealIndx.ind',
            osmanlica: null,
            coverTheme: 'gold-brown',
            coverImage: 'covers/barla_lahikasi.jpg',
            spineText: 'بارلا لاحقه‌سى'
        },
        {
            id: 'oskastamonu',
            title: 'Kastamonu Lâhikası (Osmanlıca)',
            shortTitle: 'قسطمونى لاحقه‌سى',
            author: 'Kastamonu Lâhikası',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/oskastamonu.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/oskastamonuF.txt',
            mealIndexPath: 'kutubhane/meal/oskastamonuMealIndx.ind',
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/kastamonu_lahikasi.jpg',
            spineText: 'قسطمونى لاحقه‌سى'
        },
        {
            id: 'osemirdag1',
            title: 'Emirdağ Lâhikası-1 (Osmanlıca)',
            shortTitle: 'أميرطاغ لاحقه‌سى-١',
            author: 'Emirdağ Lâhikası-1',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osemirdag1.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osemirdag1F.txt',
            mealIndexPath: 'kutubhane/meal/osemirdag1MealIndx.ind',
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/emirdag_lahikasi.jpg',
            spineText: 'أميرطاغ ١'
        },
        {
            id: 'osemirdag2',
            title: 'Emirdağ Lâhikası-2 (Osmanlıca)',
            shortTitle: 'أميرطاغ لاحقه‌سى-٢',
            author: 'Emirdağ Lâhikası-2',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osemirdag2.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osemirdag2F.txt',
            mealIndexPath: 'kutubhane/meal/osemirdag2MealIndx.ind',
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/emirdag_lahikasi.jpg',
            spineText: 'أميرطاغ ٢'
        },
        {
            id: 'osasamusa',
            title: 'Asâ-yı Mûsa (Osmanlıca)',
            shortTitle: 'عصاىِ موسى',
            author: 'Asâ-yı Mûsa',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osasamusa.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osasamusaF.txt',
            mealIndexPath: 'kutubhane/meal/osasamusaMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/asayi_musa.jpg',
            spineText: 'عصاىِ موسى'
        },
        {
            id: 'ostarihce',
            title: 'Tarihçe-i Hayat (Osmanlıca)',
            shortTitle: 'تأريخچهءِ حيات',
            author: 'Tarihçe-i Hayat',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/ostarihce1.and',
                'kutubhane/osrisaleler/ostarihce2.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/ostarihceF.txt',
            mealIndexPath: 'kutubhane/meal/ostarihceMealIndx.ind',
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/tarihce_i_hayat.jpg',
            spineText: 'تأريخچهءِ حيات'
        },
        {
            id: 'osstgayb',
            title: 'Sikke-i Tasdik-i Gaybî (Osmanlıca)',
            shortTitle: 'سكّهِٔ تصديقِ غيبى',
            author: 'Sikke-i Tasdik-i Gaybî',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osstgayb.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osstgaybF.txt',
            mealIndexPath: 'kutubhane/meal/osstgaybMealIndx.ind',
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/sikke_i_tasdik_i_gaybi.jpg',
            spineText: 'سكّهِٔ تصديقِ غيبى'
        },
        {
            id: 'osmuhakemat',
            title: 'Muhâkemat (Osmanlıca)',
            shortTitle: 'محاكمات',
            author: 'Muhâkemat',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osmuhakemat.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osmuhakematF.txt',
            mealIndexPath: 'kutubhane/meal/osmuhakematMealIndx.ind',
            osmanlica: null,
            coverTheme: 'gold-brown',
            coverImage: 'covers/muhakemat.jpg',
            spineText: 'محاكمات'
        },
        {
            id: 'ossiracnur',
            title: "Siracü'n-Nur (Osmanlıca)",
            shortTitle: 'سراج النور',
            author: "Siracü'n-Nur",
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/ossiracnur.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/ossiracnurF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/siracun_nur.jpg',
            spineText: 'سراج النور'
        },
        {
            id: 'oszulfikar',
            title: 'Zülfikar (Osmanlıca)',
            shortTitle: 'ذوالفقار',
            author: 'Zülfikar',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/oszulfikar1.and',
                'kutubhane/osrisaleler/oszulfikar2.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/oszulfikarF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/zulfikar.jpg',
            spineText: 'ذوالفقار'
        },
        {
            id: 'ostilsimlar',
            title: 'Tılsımlar Mecmuası (Osmanlıca)',
            shortTitle: 'طلسملر',
            author: 'Tılsımlar Mecmuası',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/ostilsimlar.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/ostilsimlarF.txt',
            mealIndexPath: 'kutubhane/meal/ostilsimlarMealIndx.ind',
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/tilsimlar.jpg',
            spineText: 'طلسملر'
        },
        {
            id: 'osfihrist',
            title: 'Fihrist Risalesi (Osmanlıca)',
            shortTitle: 'فهرست رساله‌سى',
            author: 'Fihrist Risalesi',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/osfihrist.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/osfihristF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/fihrist.jpg',
            spineText: 'فهرست رساله‌سى'
        },
        {
            id: 'ostefekkurname',
            title: 'Tefekkürnâme (Osmanlıca)',
            shortTitle: 'تفكّرنامه',
            author: 'Tefekkürnâme',
            subtitle: 'Risale-i Nur Külliyatı (Osmanlıca)',
            category: 'osmanlica',
            rtlBook: true,
            ottomanBook: true,
            parts: [
                'kutubhane/osrisaleler/ostefekkurname.and'
            ],
            fihristPath: 'kutubhane/osrisaleler/ostefekkurnameF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/tefekkurname.jpg',
            spineText: 'تفكّرنامه'
        },
        // ==================== ARAPÇA RİSALE-İ NUR (8. RAF) ====================
        // İlk 7 kitap: Külliyat sırası (Sözler, Lem'alar, Mektubat, Şualar, İşârâtü'l-İ'câz, Mesnevî-i Nûriye, Barla Lâhikası)
        {
            id: 'ar_sozler',
            title: 'Sözler (الكلمات - Harekeli)',
            shortTitle: 'الكلمات',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور (مشكّل)',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_sozler1.and',
                'kutubhane/ar_risaleler/ar_sozler2.and',
                'kutubhane/ar_risaleler/ar_sozler3.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_sozlerF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/ar_kelimat.jpg',
            spineText: 'الكلمات'
        },
        {
            id: 'ar_lemalar',
            title: "Lem'alar (اللَّمَعَات - Harekeli)",
            shortTitle: 'اللَّمَعَات',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور (مشكّل)',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_lemalar1.and',
                'kutubhane/ar_risaleler/ar_lemalar2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_lemalarF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/ar_lemaat.jpg',
            spineText: 'اللَّمَعَات'
        },
        {
            id: 'ar_mektubat',
            title: 'Mektubat (المَكتُوبَات - Harekeli)',
            shortTitle: 'المَكتُوبَات',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور (مشكّل)',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_mektubat1.and',
                'kutubhane/ar_risaleler/ar_mektubat2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_mektubatF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/ar_mektubat.jpg',
            spineText: 'المَكتُوبَات'
        },
        {
            id: 'arsuaat',
            title: 'Şualar (الشعاعات)',
            shortTitle: 'الشعاعات',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/arsuaat1.and',
                'kutubhane/ar_risaleler/arsuaat2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/arsuaatF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/ar_suaat.jpg',
            spineText: 'الشعاعات'
        },
        {
            id: 'arisarat',
            title: "İşârâtü'l-İ'câz (إشارات الإعجاز)",
            shortTitle: 'إشارات الإعجاز',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'إشارات الإعجاز في مظان الإيجاز',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/arisarat.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/arisaratF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/ar_isarat.jpg',
            spineText: 'إشارات الإعجاز'
        },
        {
            id: 'armesnevi',
            title: 'Mesnevî-i Nûriye (المثنوي العربي النوري)',
            shortTitle: 'المثنوي العربي النوري',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/armesnevi.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/armesneviF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/ar_mesnevi.jpg',
            spineText: 'المثنوي العربي النوري'
        },
        {
            id: 'ar_barla',
            title: 'Barla Lâhikası (ملحق بارلا)',
            shortTitle: 'ملحق بارلا',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_barla.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_barlaF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/ar_barla.jpg',
            spineText: 'ملحق بارلا'
        },
        // Kalan Arapça kitaplar (alfabetik sıra)
        {
            id: 'ar_asamusa',
            title: 'Asâ-yı Mûsâ (عَصَا مُوسَى)',
            shortTitle: 'عَصَا مُوسَى',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_asamusa.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_asamusaF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/ar_asamusa.jpg',
            spineText: 'عَصَا مُوسَى'
        },
        {
            id: 'ar_emirdag1',
            title: 'Emirdağ Lâhikası-1 (ملحق أميـرداغ الأوّل)',
            shortTitle: 'ملحق أميـرداغ ١',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_emirdag1.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_emirdag1F.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/ar_emirdag1.jpg',
            spineText: 'ملحق أميـرداغ ١'
        },
        {
            id: 'ar_emirdag2',
            title: 'Emirdağ Lâhikası-2 (ملحق أميـرداغ الثّاني)',
            shortTitle: 'ملحق أميـرداغ ٢',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_emirdag2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_emirdag2F.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'crimson',
            coverImage: 'covers/ar_emirdag2.jpg',
            spineText: 'ملحق أميـرداغ ٢'
        },
        {
            id: 'ar_kastamonu',
            title: 'Kastamonu Lâhikası (ملحق قسطموني)',
            shortTitle: 'ملحق قسطموني',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_kastamonu.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_kastamonuF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/ar_kastamonu.jpg',
            spineText: 'ملحق قسطموني'
        },
        {
            id: 'arlemaat',
            title: "Lem'alar (اللمعات)",
            shortTitle: 'اللمعات',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/arlemaat1.and',
                'kutubhane/ar_risaleler/arlemaat2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/arlemaatF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'emerald',
            coverImage: 'covers/ar_lemaat.jpg',
            spineText: 'اللمعات'
        },
        {
            id: 'armektubat',
            title: 'Mektubat (المكتوبات)',
            shortTitle: 'المكتوبات',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/armektubat1.and',
                'kutubhane/ar_risaleler/armektubat2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/armektubatF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'navy',
            coverImage: 'covers/ar_mektubat.jpg',
            spineText: 'المكتوبات'
        },
        {
            id: 'armelahik',
            title: 'Mülâhak / El-Melâhık (الملاحق)',
            shortTitle: 'الملاحق',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'الملاحق في فقه دعوة النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/armelahik.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/armelahikF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'plum',
            coverImage: 'covers/ar_melahik.jpg',
            spineText: 'الملاحق'
        },
        {
            id: 'arsaykal',
            title: "Saykalü'l-İslâm (صيقل الإسلام)",
            shortTitle: 'صيقل الإسلام',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/arsaykal.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/arsaykalF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'gold-brown',
            coverImage: 'covers/ar_saykal.jpg',
            spineText: 'صيقل الإسلام'
        },
        {
            id: 'arkelimat',
            title: 'Sözler / El-Kelimât (الكلمات)',
            shortTitle: 'الكلمات',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'كليات رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/arkelimat1.and',
                'kutubhane/ar_risaleler/arkelimat2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/arkelimatF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'burgundy',
            coverImage: 'covers/ar_kelimat.jpg',
            spineText: 'الكلمات'
        },
        {
            id: 'ar_tarihce',
            title: 'Tarihçe-i Hayat / Sîret (سيرة بديع الزمان)',
            shortTitle: 'سيرة بديع الزمان',
            author: 'بديع الزمان سعيد النورسي',
            subtitle: 'سيرة مؤلف رسائل النور',
            category: 'arapca',
            rtlBook: true,
            arabicBook: true,
            parts: [
                'kutubhane/ar_risaleler/ar_tarihce1.and',
                'kutubhane/ar_risaleler/ar_tarihce2.and'
            ],
            fihristPath: 'kutubhane/ar_risaleler/ar_tarihceF.txt',
            mealIndexPath: null,
            osmanlica: null,
            coverTheme: 'teal',
            coverImage: 'covers/ar_siret.jpg',
            spineText: 'سيرة بديع الزمان'
        }
    ];

    /**
     * Resmî çapraz dil geçiş indeksine (*GecisIndx.ind) sahip kitap kimlikleri.
     * Dosyalar app/src/main/assets/kutubhane/gecisIndx/<id>GecisIndx.ind konumundadır.
     */
    const GECIS_INDEXED_IDS = new Set([
        'sozler', 'lemalar', 'mektubat', 'sualar', 'isarat',
        'mesnevi', 'barla', 'asamusa', 'emirdag1', 'emirdag2', 'imankufur',
        'kastamonu', 'muhakemat', 'tarihce', 'tilsimlar', 'zulfikar', 'stgayb',
        'ossozler', 'oslemalar', 'osmektubat', 'ossualar', 'osisarat', 'osmesnevi',
        'osbarla', 'oskastamonu', 'osemirdag1', 'osemirdag2', 'osasamusa',
        'ostarihce', 'osstgayb', 'oszulfikar', 'ostilsimlar',
        'ar_sozler', 'ar_lemalar', 'ar_mektubat', 'arsuaat', 'arisarat', 'armesnevi',
        'ar_barla', 'ar_asamusa', 'ar_emirdag1', 'ar_emirdag2', 'ar_kastamonu',
        'arlemaat', 'armektubat', 'arkelimat', 'ar_tarihce'
    ]);

    /**
     * Türkçe ↔ Osmanlıca ↔ Arapça paralel kitap eşleşmeleri.
     */
    const PARALLEL_BOOK_GROUPS = [
        { tr: 'sozler', os: 'ossozler', ar: 'ar_sozler', arAlts: ['arkelimat'] },
        { tr: 'lemalar', os: 'oslemalar', ar: 'ar_lemalar', arAlts: ['arlemaat'] },
        { tr: 'mektubat', os: 'osmektubat', ar: 'ar_mektubat', arAlts: ['armektubat'] },
        { tr: 'sualar', os: 'ossualar', ar: 'arsuaat' },
        { tr: 'isarat', os: 'osisarat', ar: 'arisarat' },
        { tr: 'mesnevi', os: 'osmesnevi', ar: 'armesnevi' },
        { tr: 'barla', os: 'osbarla', ar: 'ar_barla' },
        { tr: 'asamusa', os: 'osasamusa', ar: 'ar_asamusa' },
        { tr: 'emirdag1', os: 'osemirdag1', ar: 'ar_emirdag1' },
        { tr: 'emirdag2', os: 'osemirdag2', ar: 'ar_emirdag2' },
        { tr: 'kastamonu', os: 'oskastamonu', ar: 'ar_kastamonu' },
        { tr: 'tarihce', os: 'ostarihce', ar: 'ar_tarihce' },
        { tr: 'stgayb', os: 'osstgayb', ar: null },
        { tr: 'muhakemat', os: 'osmuhakemat', ar: null },
        { tr: 'siracnur', os: 'ossiracnur', ar: null },
        { tr: 'zulfikar', os: 'oszulfikar', ar: null },
        { tr: 'tilsimlar', os: 'ostilsimlar', ar: null },
        { tr: 'fihrist', os: 'osfihrist', ar: null },
        { tr: 'kuranmeal', os: null, ar: 'kuran' }
    ];

    const byId = new Map();
    for (let i = 0; i < BOOKS_CATALOG.length; i++) {
        const b = BOOKS_CATALOG[i];
        byId.set(b.id, b);
        if (GECIS_INDEXED_IDS.has(b.id)) {
            b.gecisIndexPath = 'kutubhane/gecisIndx/' + b.id + 'GecisIndx.ind';
        }
    }

    for (let g = 0; g < PARALLEL_BOOK_GROUPS.length; g++) {
        const grp = PARALLEL_BOOK_GROUPS[g];
        const memberIds = [];
        if (grp.tr) memberIds.push({ id: grp.tr, lang: 'tr' });
        if (Array.isArray(grp.trAlts)) {
            for (let i = 0; i < grp.trAlts.length; i++) memberIds.push({ id: grp.trAlts[i], lang: 'tr' });
        }
        if (grp.os) memberIds.push({ id: grp.os, lang: 'os' });
        if (grp.ar) memberIds.push({ id: grp.ar, lang: 'ar' });
        if (Array.isArray(grp.arAlts)) {
            for (let i = 0; i < grp.arAlts.length; i++) memberIds.push({ id: grp.arAlts[i], lang: 'ar' });
        }

        const arPrimaryMeta = grp.ar ? byId.get(grp.ar) : null;
        for (let m = 0; m < memberIds.length; m++) {
            const meta = byId.get(memberIds[m].id);
            if (!meta) continue;
            meta.parallelLinks = {
                tr: memberIds[m].lang === 'tr' ? meta.id : (grp.tr || null),
                os: memberIds[m].lang === 'os' ? meta.id : (grp.os || null),
                ar: memberIds[m].lang === 'ar' ? meta.id : (grp.ar || null)
            };
            if (memberIds[m].lang === 'tr' && arPrimaryMeta && !meta.arapca) {
                meta.arapca = {
                    bookId: arPrimaryMeta.id,
                    title: arPrimaryMeta.title
                };
            }
        }
    }

    function getBookLangKey(bookMeta) {
        if (!bookMeta) return 'tr';
        if (bookMeta.ottomanBook || bookMeta.category === 'osmanlica') return 'os';
        if (bookMeta.arabicBook || bookMeta.category === 'arapca' || bookMeta.id === 'kuran' || bookMeta.uniformArabic) return 'ar';
        return 'tr';
    }

    function getParallelBookId(bookId, targetLang) {
        const meta = byId.get(bookId);
        if (!meta || !meta.parallelLinks) return null;
        return meta.parallelLinks[targetLang] || null;
    }

    global.BOOKS_CATALOG = BOOKS_CATALOG;
    global.PARALLEL_BOOK_GROUPS = PARALLEL_BOOK_GROUPS;
    global.getBookLangKey = getBookLangKey;
    global.getParallelBookId = getParallelBookId;
})(window);
