import baptismDay from '../assets/about/baptism-day.jpg';
import children from '../assets/about/children.jpg';
import church from '../assets/about/church.jpg';
import choir from '../assets/about/choir.jpg';
import concert from '../assets/about/concert.jpg';
import house from '../assets/about/house-1960.jpg';
import lake from '../assets/about/lake.jpg';
import portal from '../assets/about/portal.jpg';
import sermon from '../assets/about/sermon.jpg';
import street from '../assets/about/street.jpg';
import worship from '../assets/about/worship.jpg';
import postcard from '../assets/history/ozerki-postcard.jpg';
import radstock from '../assets/history/radstock.jpg';
import korfPashkov from '../assets/history/korf-pashkov.jpg';
import bobrinsky from '../assets/history/bobrinsky.jpg';
import okhta1940s from '../assets/history/okhta-1940s.jpg';
import okhtaHarvest from '../assets/history/okhta-harvest-1955.jpg';
import okhtaChoir from '../assets/history/okhta-choir.jpg';
import trinity from '../assets/history/trinity-church.jpg';
import consecration from '../assets/history/consecration-1983.jpg';
import billyGraham from '../assets/history/billy-graham-1984.jpg';
import choir1985 from '../assets/history/choir-1985.jpg';
import baptism from '../assets/history/baptism.jpg';

// Снимки страниц «О церкви» и «История церкви». caption — что на снимке, он же alt.
// С Викисклада (CC BY-SA) — с автором и страницей файла для подписи (components/PhotoCredits.jsx);
// архивные снимки из историй церкви в Instagram (assets/history) и снимки церкви сегодня — без них.
export const aboutPhotos = {
  // Церковь сегодня — обложка «О церкви» (pages/About.jsx).
  worship: { src: worship, width: 2000, height: 1332, caption: 'Прославление на богослужении' },
  choir: { src: choir, width: 2000, height: 1333, caption: 'Хор церкви на богослужении' },
  sermon: { src: sermon, width: 2000, height: 1332, caption: 'Проповедь на богослужении' },
  baptismDay: { src: baptismDay, width: 2000, height: 1333, caption: 'Перед крещением' },
  concert: { src: concert, width: 2000, height: 1333, caption: 'Служение хора в главном зале' },
  street: { src: street, width: 2000, height: 1335, caption: 'Молодёжь поёт на улицах города' },
  children: { src: children, width: 2000, height: 1333, caption: 'Детское служение' },
  church: {
    src: church, width: 1400, height: 1050,
    caption: 'Здание церкви на Большой Озёрной, 27',
    author: 'Александров',
    href: 'https://commons.wikimedia.org/wiki/File:St._Petersburg._Church_of_the_Holy_Trinity_(1900-1904)._Bolshaya_Ozernaya_ulitsa.JPG',
  },
  house: {
    src: house, width: 1400, height: 942,
    caption: 'Здание на Большой Озёрной в 1960 году',
    author: 'Vitold Muratov',
    href: 'https://commons.wikimedia.org/wiki/File:%D0%9F%D0%B5%D1%82%D0%B5%D1%80%D0%B1%D1%83%D1%80%D0%B3.%D0%9E%D0%B7%D0%B5%D1%80%D0%BA%D0%B8.%D0%A6.%D0%9F%D1%80%D0%B5%D1%81%D0%B2%D1%8F%D1%82%D0%BE%D0%B9_%D0%A2%D1%80%D0%BE%D0%B8%D1%86%D1%8B.jpg',
  },
  lake: {
    src: lake, width: 1400, height: 927,
    caption: 'Суздальские озёра в Озерках',
    author: 'GAlexandrova',
    href: 'https://commons.wikimedia.org/wiki/File:%D0%A1%D0%B0%D0%BD%D0%BA%D1%82-%D0%9F%D0%B5%D1%82%D0%B5%D1%80%D0%B1%D1%83%D1%80%D0%B3._%D0%A1%D1%80%D0%B5%D0%B4%D0%BD%D0%B5%D0%B5_%D0%A1%D1%83%D0%B7%D0%B4%D0%B0%D0%BB%D1%8C%D1%81%D0%BA%D0%BE%D0%B5_%D0%BE%D0%B7%D0%B5%D1%80%D0%BE.JPG',
  },
  portal: {
    src: portal, width: 1280, height: 853,
    caption: 'Вход в Дом молитвы евангельских христиан-баптистов',
    author: 'Messir',
    href: 'https://commons.wikimedia.org/wiki/File:%D0%91%D0%B0%D0%BF-%D1%82%D1%80%D0%BE.jpg',
  },
  // Архив церкви — из историй @church.pg.spb «История церкви».
  postcard: { src: postcard, width: 1000, height: 596, caption: 'Озерки на старой открытке: церковь Святой Троицы — сегодня Дом молитвы' },
  radstock: { src: radstock, width: 486, height: 800, caption: 'Лорд Гренвилл Редсток' },
  korfPashkov: { src: korfPashkov, width: 693, height: 1000, caption: 'Модест Модестович Корф и Василий Пашков' },
  bobrinsky: { src: bobrinsky, width: 830, height: 1000, caption: 'Граф Алексей Павлович Бобринский' },
  okhta1940s: { src: okhta1940s, width: 1000, height: 711, caption: 'Охта, конец 1940-х годов. В центре — пресвитер Аким Симонович Чижов' },
  okhtaHarvest: { src: okhtaHarvest, width: 1000, height: 700, caption: 'Праздник Жатвы в молитвенном доме на Охте, 1955 год. На кафедре — старший пресвитер Михаил Акимович Орлов' },
  okhtaChoir: { src: okhtaChoir, width: 1000, height: 725, caption: 'Хор церкви на Охте. В центре первого ряда — пресвитер Анатолий Николаевич Кирюханцев: при нём община переехала в Озерки' },
  trinity: { src: trinity, width: 798, height: 475, caption: 'Троицкая церковь в Озерках, на Поклонной горе' },
  consecration: { src: consecration, width: 656, height: 415, caption: 'Освящение обновлённого Дома молитвы, 30 января 1983 года' },
  billyGraham: { src: billyGraham, width: 656, height: 438, caption: 'Билли Грэм проповедует в Доме молитвы на Поклонной горе, 1984 год' },
  choir1985: { src: choir1985, width: 1000, height: 697, caption: 'Хористы и служители Дома молитвы, 1985 год' },
  baptism: { src: baptism, width: 1000, height: 728, caption: 'Крещение в баптистерии' },
};
