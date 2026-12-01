import {normalizePlace} from './catalogue.mjs';
// Local photographs preserved from the client's original destination catalogue.
const photos={
 'mussoorie':'0cd9402f347e4677',
 'goa':'65f50021fde22641',
 'jim corbett':'6ec38c4b2780dc24',
 'udaipur':'f3f5e7ac519c09fe',
 'delhi':'4e0032907aa8a663',
 'shimla':'f8fec645ecbf06fe',
 'manali':'ce4df1f0f5d43776',
 'nainital':'b59a110e544d116f',
 'kanatal':'36b37bfd13b8fd2b',
 'kausani':'1eff741c9df555a3',
 'jammu':'e5ed82c5bd010f15',
 'binsar':'ffd9982b74b0d18f',
 'jaipur':'6d4e8c48a2b4e44a',
 'munnar':'c6f9950d54f20388',
 'alleppey':'cbcc2e306b95f596',
 'kochi':'cd680a1d24a97736',
 'vagamon':'95030a6b3dff391f'
};
export function destinationImage(name){
 const file=photos[normalizePlace(name)];
 return file?`/imported/bookstayo/${file}.webp`:'/media/destination-mountain.jpg';
}
