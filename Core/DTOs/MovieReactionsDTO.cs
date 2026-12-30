using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class MovieReactionsDTO
    {
        public int UserID { get; set; }
        public int MovieID { get; set; }
        public bool? IsLike { get; set; }
    }
}
