import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TxIcon } from '@tectra-ng/icons';
import { TxTag } from '@tectra-ng/ui/tag';
import { APPS } from '../../data/apps.data';

@Component({
  selector: 'shw-apps-page',
  imports: [RouterLink, TxIcon, TxTag],
  templateUrl: './apps-page.component.html',
  styleUrl: './apps-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppsPageComponent {
  protected apps = APPS;
}
