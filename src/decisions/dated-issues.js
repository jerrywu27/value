// This registry contains hand-checked editorial material, not current attendance or inventory.
import {libraryIssue,libraryCopy} from './library-issue.js';
const s=(zh,en)=>[zh,en];
const whale={
 id:'whale-half-hour',tag:s('上海 · 看展怎么选','Shanghai · exhibition choices'),
 title:s('只剩半小时，要把 22 分钟留给鲸鱼吗？','Half an hour to spare. Would you give 22 minutes to the whales?'),
 hook:s('和朋友去浦东美术馆，一个想听完整段，一个怕赶不上下一站。先说清：这半小时从哪儿开始算？','At Museum of Art Pudong, one friend wants to hear the entire work; the other has a next stop. Where does your half-hour clock start?'),
 short:s('半小时看鲸鱼','Half an hour with the whales')
};
const whaleCopy={
 sources:[
  [s('浦东美术馆：卡罗莱娜·凯塞多《鲸鱼的致敬》','Museum of Art Pudong: Carolina Caycedo exhibition (Chinese)'),'https://museumofartpd.org.cn/exhibitiondetail?id=212'],
  [s('浦东美术馆：正在展出的项目与展厅','Museum of Art Pudong: exhibitions and galleries (Chinese)'),'https://www.museumofartpd.org.cn/exhibition'],
  [s('浦东美术馆：票务与入馆说明','Museum of Art Pudong: tickets and admission (Chinese)'),'https://museumofartpd.org.cn/ticketing']
 ],
 branches:[
  [s('人已经在展厅里了','Already in the gallery'),s('想听完整段，先留出 22 分钟。','Set aside 22 minutes if you want the whole piece.'),s('馆方标注这段声景全长 22 分钟。假设离约好碰面还有 30 分钟，听满 22 分钟只剩 8 分钟；这还没算等到开头或走出展厅。先和同伴约好几点走，不是非得听满才算来过。','The museum gives the work a 22-minute duration. If you meet your friend in 30 minutes, 22 minutes of listening leaves eight, before waiting for the beginning or walking out. Agree when to leave; a short listen counts too.'),0,'listening'],
  [s('半小时从馆门口算','The clock starts outside'),s('先核对能不能进，再决定听多久。','Check entry before budgeting listening time.'),s('馆方票务页说明，高峰可能临时限流。把购票、入馆与走到中央展厅的时间从这半小时里单独扣除。手上有票，也不等于已经站在鲸鱼下面。','The museum says it may limit entry at peak times. Budget tickets, getting inside and the walk to the Central Exhibition Hall separately. Having a ticket does not put you in front of the installation.'),2,'entry'],
  [s('同行的人想看别的','My companion has another stop'),s('约好碰头的地方，不必逛成同一条路线。','Agree on a meeting place, not identical routes.'),s('馆方展览表列出作品所在的中央展厅。各自从当日展览表挑一个去处，约好碰面时间与地点；如果不能分开逛，就只留几分钟看装置，下一站不迟到。','The exhibition list places the installation in the Central Exhibition Hall. Each of you can choose a stop from that day’s listing and agree where and when to meet. Staying together? Try a short look rather than running late.'),1,'company']
 ],
 caveat:s('编辑据馆方公开页面整理，非现场亲历。展览页列期至 2027 年 2 月 21 日；这不是实时场次、余票、排队时长或入场保证。22 分钟是作品时长，不是参观时长。请临行重查馆方公告。','Compiled from museum pages, not a visit. The exhibition page lists an end date of 21 February 2027; it does not guarantee a session, ticket, queue time or entry. The 22 minutes are the work’s duration, not the length of your visit. Recheck the museum before setting out.')
};
export const datedIssues=[{guide:libraryIssue,copy:libraryCopy},{guide:whale,copy:whaleCopy}];
export const datedBy=id=>datedIssues.find(row=>row.guide.id===id);
